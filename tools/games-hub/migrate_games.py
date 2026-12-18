"""Copy Google accounts and game saves. No deletions. Run in Google Cloud Shell."""
import argparse
import secrets
from collections import Counter
from datetime import datetime


DEST = 'click-to-conquer'
SOURCES = {
    'factory-afk': ('users', 'factory_saves'),
    'battlepass-mtx': ('battlepass_saves', 'battlepass_saves'),
    'singularity-afk': ('users', 'users'),
    'kings-hammer-7b8b6': ('saves', 'saves'),
    'eternal-front-3328d': ('users', 'users'),
}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def identity(user):
    require(user.email_verified and user.email and not user.disabled and
            len(user.provider_data) == 1 and user.provider_data[0].provider_id == 'google.com'
            and not user.custom_claims and not getattr(user, 'multi_factor', None)
            and not user.phone_number and not getattr(user, 'password_hash', None),
            'Unsupported account. Review providers and account restrictions before continuing.')
    provider = user.provider_data[0]
    require(provider.uid and (not provider.email or provider.email.lower() == user.email.lower()),
            'Google profile mismatch')
    return provider.uid, user.email.lower()

def plan(accounts):
    google, emails, mapping, pending, used = {}, {}, {}, {}, set()
    for project in [DEST, *SOURCES]:
        for user in accounts[project]:
            gid, email = identity(user)
            require(email not in emails or emails[email] == gid, 'Email belongs to different Google IDs')
            if gid in google:
                require(project != DEST and google[gid][0] == email, 'Duplicate or changed Google identity')
            else:
                uid = user.uid if project == DEST else secrets.token_hex(16)
                require(uid not in used, 'UID collision')
                used.add(uid)
                google[gid] = (email, uid)
                if project != DEST:
                    pending[uid] = user
            emails[email] = gid
            mapping[project, user.uid] = google[gid][1]
    return mapping, pending

def target(project, path, mapping):
    root, dest = SOURCES[project]
    parts = path.split('/')
    require(parts[0] == root and len(parts) >= 2 and (project, parts[1]) in mapping,
            project + ': unknown collection or orphaned save')
    if project == 'singularity-afk':
        require(parts[2:] == ['games', 'singularity'], 'Unexpected Singularity path')
    elif project == 'eternal-front-3328d':
        require(len(parts) == 4 and parts[2] in ['campaigns','planets'], 'Unexpected campaign path')
    elif project != 'kings-hammer-7b8b6':
        require(len(parts) == 2, 'Unexpected nested data')
    return '/'.join([dest, mapping[project, parts[1]], *parts[2:]])

def remap(value, old, new):
    if isinstance(value, dict):
        return {k:remap(v,old,new) for k,v in value.items()}
    if isinstance(value, list):
        return [remap(v,old,new) for v in value]
    if isinstance(value, str):
        if value == old: return new
        require(old not in value, 'Embedded UID needs review')
    require(isinstance(value,(str,bytes,bool,int,float,datetime,type(None))), 'Unsupported field type')
    return value

def scan(db,collection):
    # list_documents includes missing parents whose subcollections exist.
    refs = list(collection.list_documents())
    for start in range(0,len(refs),100):
        for snap in db.get_all(refs[start:start+100]):
            if snap.exists:
                yield snap.reference.path, snap.to_dict()
    for ref in refs:
        for child in ref.collections():
            yield from scan(db,child)

def run(apply):
    import firebase_admin
    from firebase_admin import auth, firestore
    apps = {p:firebase_admin.initialize_app(options={'projectId':p},name=p) for p in [DEST,*SOURCES]}
    db = {p:firestore.client(app) for p,app in apps.items()}
    def users():
        return {p:list(auth.list_users(app=a).iterate_all()) for p,a in apps.items()}
    initial = users()
    mapping, pending = plan(initial)
    print('Accounts by project:', {p:len(v) for p,v in initial.items()})
    print('New Google accounts:',len(pending))
    def collect(mapping):
        result = {}
        for p in SOURCES:
            for collection in db[p].collections():
                for path, data in scan(db[p],collection):
                    key = target(p,path,mapping)
                    require(key not in result, 'Duplicate destination save')
                    result[key] = remap(data,path.split('/')[1],key.split('/')[1])
        return result
    docs = collect(mapping)
    print('Documents by collection:',dict(Counter(k.split('/')[0] for k in docs)))
    out = db[DEST]
    def missing():
        keys = list(docs)
        remaining = set(keys)
        for i in range(0,len(keys),100):
            for snap in out.get_all([out.document(k) for k in keys[i:i+100]]):
                if snap.exists:
                    key = snap.reference.path
                    require(snap.to_dict() == docs[key], 'Destination conflict. No overwrites allowed.')
                    remaining.remove(key)
        return remaining
    todo = missing()
    print('New documents:', len(todo))
    if not apply:
        print('Dry run complete. No changes.')
        return
    current = users()
    def signature(batch):
        return {(p,u.uid,identity(u)) for p,us in batch.items() for u in us}
    require(signature(initial)==signature(current),'Accounts changed. Repeat dry run.')
    for uid,u in pending.items():
        provider = u.provider_data[0]
        record = auth.ImportUserRecord(uid=uid,email=u.email,email_verified=True,
            display_name=u.display_name,photo_url=u.photo_url,
            provider_data=[auth.UserProvider(uid=provider.uid,provider_id='google.com',
                email=u.email,display_name=provider.display_name,photo_url=provider.photo_url)])
        require(auth.import_users([record], app=apps[DEST]).failure_count==0,'Account import failed')
    after, rest = plan(users())
    require(not rest and all(after.get(k)==v for k,v in mapping.items()),'Account verification failed')
    for i in range(0,len(todo),100):
        batch = out.batch()
        for k in sorted(todo)[i:i+100]:
            batch.create(out.document(k),docs[k])
        batch.commit()
    require(not missing(),'Missing documents after copy')
    require(collect(after)==docs,'Source saves changed during copy. Keep old games online and reconcile.')
    print('Verified all copied accounts and documents. No source data was deleted.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--apply',action='store_true')
    try:
        run(parser.parse_args().apply)
    except ValueError as e:
        print('Stopped:',str(e) if type(e) is ValueError else type(e).__name__)
        raise SystemExit(1)
    except Exception as e:
        print('Stopped:',type(e).__name__, 'Check access to all six projects. Do not switch games.')
        raise SystemExit(1)
