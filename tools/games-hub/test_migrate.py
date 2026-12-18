from types import SimpleNamespace as Record
from migrate_games import *
import unittest

def user(uid, gid, email):
    p = Record(uid=gid, email=email, provider_id='google.com')
    return Record(email=email, uid=uid, provider_data=[p], email_verified=True,
                  disabled=False, custom_claims=None, phone_number=None)

class Migration(unittest.TestCase):
    def setUp(self):
        self.data = {p:[user(p,'same','player@example.org')] for p in [DEST,*SOURCES]}
        self.ids, pending = plan(self.data)
        self.assertFalse(pending)
    def test_paths(self):
        for p,suffix,want in [
            ('factory-afk','','factory_saves/'),
            ('battlepass-mtx','','battlepass_saves/'),
            ('singularity-afk','/games/singularity','users/'),
            ('kings-hammer-7b8b6','/ops/op1','saves/'),
            ('eternal-front-3328d','/campaigns/test','users/')]:
            self.assertEqual(target(p,SOURCES[p][0]+'/'+p+suffix,self.ids),want+DEST+suffix)
    def test_orphan(self):
        with self.assertRaises(ValueError): target('factory-afk','users/unknown',self.ids)
    def test_collision(self):
        self.data['factory-afk'].append(user('different','new','player@example.org'))
        with self.assertRaises(ValueError): plan(self.data)
    def test_new(self):
        self.data[DEST]=[]
        ids,pending=plan(self.data)
        self.assertEqual(len(pending),1)
        self.assertEqual(len(set(ids.values())),1)
    def test_nested(self):
        self.assertEqual(remap([{'accountId':'old'}],'old','new'),[{'accountId':'new'}])
        with self.assertRaises(ValueError): remap('prefix-old','old','new')
    def test_unknown_provider(self):
        self.data[DEST][0].provider_data[0].provider_id='password'
        with self.assertRaises(ValueError): plan(self.data)
    def test_scope(self):
        self.assertEqual(len(SOURCES),5)
        self.assertTrue(all('pmp' not in p for p in SOURCES))

if __name__=='__main__': unittest.main()
