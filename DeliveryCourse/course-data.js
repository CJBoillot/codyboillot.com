/* Delivery Management for Data & AI: course content.
   One entry per session. A session with `read` and `quiz` is playable;
   one without them shows its goal and topics with a "being written" note.
   To add a lesson, fill in read / apply / say / quiz on its entry. */
window.COURSE = {
  title: "Delivery Management for Data & AI",
  passMark: 0.8,
  parts: [
    {
      id: "delivery",
      tag: "Part 1",
      title: "Delivery in a data consulting firm",
      blurb: "How consulting delivery works commercially, and how data moves from a source system to a dashboard.",
      sessions: [
        {
          n: 1, date: "Mon, Dec 7",
          title: "The Delivery Manager role in consulting",
          goal: "Explain what a Delivery Manager owns that a Scrum Master or program manager does not: the contract, the money and the client.",
          topics: ["Who owns what on an engagement", "MSA, SOW and change orders", "Fixed price vs. time and materials", "Utilization, margin and realization"],
          read: [
            { h: "What the role owns", p: [
              "A Scrum Master owns how a team works. A program manager owns how several teams line up behind a goal. A Delivery Manager in a consulting firm owns the engagement: the promise the firm sold, delivered on time, at the quality agreed, at a profit, with a client who wants to buy again.",
              "That adds two things most internal roles never carry. The first is commercial accountability: every hour the team works is either billed to a client or paid for by the firm. The second is the client relationship: the Delivery Manager is the person the client calls when something is off, and the person who tells the client no."
            ]},
            { h: "The paper: MSA, SOW, change order", p: [
              "A master services agreement (MSA) is signed once per client. It holds the legal terms: liability, confidentiality, payment terms, who owns the work.",
              "A statement of work (SOW) is signed per engagement and sits under the MSA. It names the scope, the deliverables, the timeline, the price, the assumptions the price depends on, and how the client accepts the work. When a dispute comes up, the SOW is what both sides read.",
              "A change order amends a SOW. It is how new scope gets a price and a date instead of being absorbed quietly. A Delivery Manager who knows the SOW's assumptions and out-of-scope list can say “yes, and here is what it costs” instead of yes or no."
            ]},
            { h: "How the work is priced", p: [
              "Time and materials (T&M): the client pays for hours worked at an agreed rate, often up to a not-to-exceed cap. Scope can move freely, and the client carries the risk of the work taking longer.",
              "Fixed price: the client pays an agreed amount for agreed deliverables. The firm carries the risk. If the estimate was low or scope grows without a change order, the extra hours come out of the firm's margin.",
              "Retainer or managed services: a monthly fee for a set capacity or a service level, common for supporting data platforms and dashboards after they launch.",
              "Staff augmentation: the firm places people on the client's team and the client directs the work. There is the least delivery risk here, and the least room for the firm to add value."
            ]},
            { h: "The four numbers", p: [
              "Utilization is billable hours divided by available hours. A consultant who bills 32 of 40 hours is 80% utilized. People between projects are “on the bench” and cost the firm money.",
              "Bill rate is what the client pays per hour. Cost rate is what that hour costs the firm, including salary and benefits.",
              "Gross margin is revenue minus delivery cost, divided by revenue. An hour billed at $175 that costs $95 earns a margin of about 46%.",
              "Realization is how much of the work done actually gets billed. Hours written off to fix a mistake or keep a client happy lower it. High utilization with poor realization means a busy team that is not earning."
            ]},
            { h: "How margin erodes", p: [
              "Take a fixed-price project sold at $120,000 and estimated at 700 hours with a $95 cost rate. Planned cost is $66,500 and planned margin is about 45%.",
              "If the work takes 900 hours, cost becomes $85,500 and margin falls to about 29%. Nothing dramatic happened: 200 extra hours, spread over ten weeks, is four hours a week per person on a five-person team.",
              "This is why Delivery Managers track burn (hours used against hours planned) every week, compare it with how much of the work is actually done, and raise a change order as soon as scope moves."
            ]},
            { h: "Governance the client sees", p: [
              "A weekly status report with red, amber or green health for scope, schedule and budget. A RAID log of risks, assumptions, issues and dependencies. A steering committee with the client's sponsor every few weeks for decisions and escalations. Written acceptance of each deliverable, because acceptance is usually what triggers an invoice."
            ]}
          ],
          apply: {
            prompt: "You run a fixed-price dashboard project: $120,000, ten weeks, estimated at 700 hours with a $95 cost rate. In week 5 the client's director asks you to add two more data sources. Your lead engineer estimates 120 extra hours. Work out what happens to margin if you absorb the request, then write the options you would bring to the client.",
            steps: ["Calculate the planned margin.", "Calculate the margin if you absorb 120 hours with no change order.", "Write three options you could offer the client, each with its cost and its effect on the date."],
            answer: [
              "Planned: cost $66,500, margin ($120,000 − $66,500) ÷ $120,000 ≈ 45%.",
              "Absorbed: 820 hours × $95 = $77,900, margin ≈ 35%. Ten points of margin gone on one request.",
              "Option A, change order: add both sources for the price of 120 hours and move the date by the time they take.",
              "Option B, swap: add the sources and remove something of equal size from the current scope, so price and date hold.",
              "Option C, phase two: finish as planned and scope the new sources as a follow-on SOW.",
              "Bring all three with a recommendation. The client chooses; you do not decide for them by saying yes."
            ]
          },
          say: {
            q: "“You have run Scrum teams and managed engineers. How is being a Delivery Manager at a consulting firm different?”",
            hints: [
              "Start with what stays the same: you still remove blockers, protect the team and keep delivery predictable.",
              "Name the two additions: commercial accountability (margin, utilization, the SOW) and owning the client relationship.",
              "Give one example from your own client-facing work where scope moved and you presented options with trade-offs.",
              "Close on why you want that accountability rather than treating it as a burden."
            ]
          },
          quiz: [
            { q: "Which document defines the scope, deliverables, price and acceptance terms for one specific engagement?",
              options: ["Master services agreement", "Statement of work", "Change order", "RAID log"], a: 1,
              why: "The SOW covers one engagement. The MSA holds the legal terms for the whole client relationship." },
            { q: "On a fixed-price project, who carries the cost when the work takes more hours than estimated?",
              options: ["The client", "The consulting firm", "They split it evenly", "Whoever signed the MSA"], a: 1,
              why: "The price is fixed, so extra hours reduce the firm's margin unless a change order covers them." },
            { q: "A consultant has 40 available hours this week and bills 30. What is their utilization?",
              options: ["30%", "70%", "75%", "133%"], a: 2,
              why: "Utilization is billable hours divided by available hours: 30 ÷ 40 = 75%." },
            { q: "An hour is billed at $200 and costs the firm $120. What is the gross margin on that hour?",
              options: ["40%", "60%", "67%", "80%"], a: 0,
              why: "($200 − $120) ÷ $200 = 40%." },
            { q: "A team is 95% utilized, but a fifth of its hours were written off and never invoiced. Which measure exposes the problem?",
              options: ["Utilization", "Bill rate", "Realization", "Velocity"], a: 2,
              why: "Realization compares what was billed with the work done. Utilization alone hides write-offs." },
            { q: "Mid-project, the client asks for something outside the SOW. What is the strongest first move?",
              options: ["Agree, to protect the relationship", "Refuse, because it is out of scope", "Size it and bring options with cost and date impact", "Ask the team to fit it in quietly"], a: 2,
              why: "Options with trade-offs keep the relationship and the margin. The client decides with the cost in view." }
          ]
        },
        { n: 2, date: "Tue, Dec 8", title: "The modern data stack, end to end",
          goal: "Draw the path from source systems to a dashboard and name what happens at each step.",
          topics: ["Source systems and ingestion", "Warehouse, lake and lakehouse", "ETL vs. ELT and transformation", "The semantic layer and BI tools"] },
        { n: 3, date: "Wed, Dec 9", title: "The platforms in plain English",
          goal: "Say what each major data platform does and why a client would pick it.",
          topics: ["Snowflake and Databricks", "Microsoft Fabric and Power BI", "AWS data services", "Tableau and other BI tools"] },
        { n: 4, date: "Thu, Dec 10", title: "Data modeling, quality and governance",
          goal: "Talk through how data is shaped, tested and protected before anyone trusts a number.",
          topics: ["Facts, dimensions and star schemas", "Data quality tests", "Lineage and catalogs", "Access control and personal data"] },
        { n: 5, date: "Fri, Dec 11", title: "Running a data project",
          goal: "Estimate, de-risk and close out a pipeline or dashboard build.",
          topics: ["Discovery and requirements for analytics", "Estimating data work", "Definition of done and user acceptance", "Where data projects fail"] }
      ]
    },
    {
      id: "ai",
      tag: "Part 2",
      title: "AI implementation",
      blurb: "What the technology is, how it connects to a client's data, and what it takes to ship it safely.",
      sessions: [
        { n: 6, date: "Mon, Dec 14", title: "AI vocabulary for delivery leads",
          goal: "Use the core terms correctly and tell machine learning, generative AI and agents apart.",
          topics: ["Machine learning vs. generative AI", "Models, tokens and context windows", "Embeddings", "Prompting, fine-tuning and retrieval"] },
        { n: 7, date: "Tue, Dec 15", title: "AI on enterprise data",
          goal: "Explain how a model answers from a client's own data and why data readiness decides the outcome.",
          topics: ["Retrieval-augmented generation", "Vector search", "Data readiness", "AI inside BI tools"] },
        { n: 8, date: "Wed, Dec 16", title: "Agents and automation",
          goal: "Describe what an agent is, where a person stays in the loop, and when to build or buy.",
          topics: ["Tool use and connectors", "Workflow automation", "Human-in-the-loop design", "Build vs. buy"] },
        { n: 9, date: "Thu, Dec 17", title: "Testing and shipping AI",
          goal: "Explain how AI features are tested and monitored when the same input can give different output.",
          topics: ["Evaluations", "Hallucinations and grounding", "Monitoring in production", "Cost and latency"] },
        { n: 10, date: "Fri, Dec 18", title: "AI risk and governance",
          goal: "Discuss the risks a client will ask about and the controls that answer them.",
          topics: ["Privacy and data handling", "Prompt injection", "Client AI policies", "Regulatory frameworks"] }
      ]
    },
    {
      id: "ready",
      tag: "Part 3",
      title: "Delivering AI and interview readiness",
      blurb: "Taking AI work from idea to adoption, then turning the course into interview answers.",
      sessions: [
        { n: 11, date: "Mon, Dec 21", title: "The AI project lifecycle",
          goal: "Choose use cases, frame the return, and explain why pilots stall before production.",
          topics: ["Use-case selection", "Return on investment", "Proof of concept, pilot, production", "Scoping uncertain work"] },
        { n: 12, date: "Tue, Dec 22", title: "Adoption and change management",
          goal: "Plan the rollout, training and measurement that make an AI tool get used.",
          topics: ["Stakeholders and champions", "Training plans", "Adoption metrics", "Handling resistance"] },
        { n: 13, date: "Wed, Dec 23", title: "Translating your experience",
          goal: "Map your own projects to Delivery Manager stories and drill technical questions.",
          topics: ["Story bank", "Technical question drills", "Talking about gaps", "Questions to ask a CEO"] },
        { n: 14, date: "Thu, Dec 24", title: "Mock technical interview",
          goal: "Run a full mock interview and leave with a one-page cheat sheet.",
          topics: ["Full mock", "Self-review", "One-page cheat sheet"] }
      ]
    }
  ]
};
