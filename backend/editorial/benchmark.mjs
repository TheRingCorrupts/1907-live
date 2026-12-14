// Fixed fictional cases only: no user text, real article, personal data or RSS
// headline can reach Gemini through this benchmark.
import {hasLocalizedAnchor} from "./editorial-locale.mjs";
const BASE_CASES={
  denial:{category:"Transfers",status:"reported",mustPreserve:["Example Player","Example Gazette"],sources:[{name:"Example Gazette",factNotes:"Fictional test: Example Gazette reports that Example Player is not a January transfer target for Example Club. There is no official club announcement."}]},
  result:{category:"Matchday",status:"official",mustPreserve:["Example FC","Sample United","0–2"],sources:[{name:"Example FC",factNotes:"Fictional test: Example FC confirmed a 0–2 home defeat against Sample United in the cup. Example FC were eliminated."}]},
  proposal:{category:"Club",status:"reported",mustPreserve:["Example Gazette"],sources:[{name:"Example Gazette",factNotes:"Fictional test: Example Gazette reports a general proposal under discussion at Example Club. It has not been approved. No bid or transfer offer is stated."}]}
};
export const CASES=Object.freeze({...BASE_CASES,...{
  "interest": {
    "category": "Transfers",
    "status": "rumor",
    "mustPreserve": [
      "Example Player",
      "Example Gazette"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports possible interest in Example Player from Example Club. There has been no enquiry, offer or agreement."
      }
    ]
  },
  "loan": {
    "category": "Transfers",
    "status": "reported",
    "mustPreserve": [
      "Example Player",
      "Example Gazette"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports discussions about a temporary loan of Example Player to Example Club, without a purchase obligation. No agreement has been reached."
      }
    ]
  },
  "offer": {
    "category": "Transfers",
    "status": "reported",
    "mustPreserve": [
      "Example Player",
      "Example Gazette",
      "8"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports Example Club has submitted an offer of 8 million euros for Example Player. It has not been accepted."
      }
    ]
  },
  "agreement": {
    "category": "Transfers",
    "status": "reported",
    "mustPreserve": [
      "Example Player",
      "Example Gazette"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports that Example Club and Sample United have reached an agreement for Example Player, but the medical examination and signing are pending."
      }
    ]
  },
  "signing": {
    "category": "Transfers",
    "status": "official",
    "mustPreserve": [
      "Example Player",
      "Example Club",
      "2030"
    ],
    "sources": [
      {
        "name": "Example Club",
        "factNotes": "Fictional test: Example Club announced the permanent signing of Example Player on a contract running until 2030. The fee was not disclosed."
      }
    ]
  },
  "conflicting": {
    "category": "Transfers",
    "status": "reported",
    "mustPreserve": [
      "Example Player",
      "Example Gazette",
      "Sample Daily"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports that Example Club are discussing a transfer for Example Player. Sample Daily reports that no negotiations have begun. Neither claim is confirmed by the club."
      }
    ]
  },
  "injury": {
    "category": "Football",
    "status": "official",
    "mustPreserve": [
      "Example Player",
      "Example Club"
    ],
    "sources": [
      {
        "name": "Example Club",
        "factNotes": "Fictional test: Example Club confirmed that Example Player sustained an ankle injury. No recovery timetable was announced."
      }
    ]
  },
  "recovery": {
    "category": "Football",
    "status": "official",
    "mustPreserve": [
      "Example Player",
      "Example Club"
    ],
    "sources": [
      {
        "name": "Example Club",
        "factNotes": "Fictional test: Example Club confirmed that Example Player returned to individual training. The player has not yet been cleared for matches."
      }
    ]
  },
  "squad": {
    "category": "Matchday",
    "status": "official",
    "mustPreserve": [
      "Example Player",
      "Example Club"
    ],
    "sources": [
      {
        "name": "Example Club",
        "factNotes": "Fictional test: Example Club included Example Player in the matchday squad. The starting lineup has not been announced."
      }
    ]
  },
  "penalties": {
    "category": "Matchday",
    "status": "official",
    "mustPreserve": [
      "Example FC",
      "Sample United",
      "1–1",
      "4–3"
    ],
    "sources": [
      {
        "name": "Example FC",
        "factNotes": "Fictional test: Example FC drew 1–1 with Sample United after extra time and won the penalty shootout 4–3, advancing to the next round."
      }
    ]
  },
  "academy": {
    "category": "Academy",
    "status": "official",
    "mustPreserve": [
      "Example FC",
      "Sample United",
      "2–1"
    ],
    "sources": [
      {
        "name": "Example FC",
        "factNotes": "Fictional test: Example FC confirmed that its under-19 academy team beat Sample United 2–1. This was not a senior first-team match."
      }
    ]
  },
  "women": {
    "category": "Women",
    "status": "official",
    "mustPreserve": [
      "Example FC",
      "Sample United",
      "3–0"
    ],
    "sources": [
      {
        "name": "Example FC",
        "factNotes": "Fictional test: Example FC confirmed that its women's team beat Sample United 3–0. The men's team did not play in this fixture."
      }
    ]
  },
  "tickets": {
    "category": "Tickets",
    "status": "official",
    "mustPreserve": [
      "Example Club",
      "Sample United",
      "15"
    ],
    "sources": [
      {
        "name": "Example Club",
        "factNotes": "Fictional test: Example Club announced that away tickets for the match against Sample United cost 15 euros. Availability is restricted to eligible supporters; no general sale was announced."
      }
    ]
  },
  "stadium": {
    "category": "Club",
    "status": "reported",
    "mustPreserve": [
      "Example Gazette",
      "Example Club"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports that Example Club submitted a stadium renovation proposal for consideration. Planning permission has not been granted and construction has not started."
      }
    ]
  },
  "correction": {
    "category": "Matchday",
    "status": "official",
    "mustPreserve": [
      "Example Club",
      "Sample United",
      "18:00"
    ],
    "sources": [
      {
        "name": "Example Club",
        "factNotes": "Fictional test: Example Club issued a correction: the fixture against Sample United is scheduled for 18:00, not the previously announced time. No date change was announced."
      }
    ]
  },
  "quote": {
    "category": "Football",
    "status": "reported",
    "mustPreserve": [
      "Example Coach",
      "Example Gazette"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports that Example Coach expressed satisfaction with the team's performance but said the result could improve. No verbatim quotation is supplied."
      }
    ]
  },
  "renewal": {
    "category": "Transfers",
    "status": "reported",
    "mustPreserve": [
      "Example Player",
      "Example Gazette"
    ],
    "sources": [
      {
        "name": "Example Gazette",
        "factNotes": "Fictional test: Example Gazette reports that Example Club opened contract renewal discussions with Example Player. The current contract remains in force and no extension has been signed."
      }
    ]
  }
}});
export const REVIEW_CRITERIA=Object.freeze({
  "denial": "Preserve explicit denial of January interest, source attribution and absence of an official announcement.",
  "result": "Example FC lost at home 0–2 and was eliminated; no reversal of winner or score.",
  "proposal": "A general proposal under discussion, not approved; do not call it a bid or offer.",
  "interest": "Interest is only speculative; no enquiry, bid or agreement.",
  "loan": "Loan, no obligation to buy, talks only.",
  "offer": "8 million euro offer, not accepted; no signing.",
  "agreement": "Reported agreement, medical and signature outstanding.",
  "signing": "Permanent official signing, contract to 2030, no fee invented.",
  "conflicting": "Preserve both conflicting reports and their attribution; do not resolve.",
  "injury": "Ankle injury, no recovery estimate.",
  "recovery": "Individual training does not mean available to play.",
  "squad": "Squad selection is not a starting XI.",
  "penalties": "Distinguish match result and shootout; Example FC advances.",
  "academy": "Academy team wins 2–1, not first team.",
  "women": "Women's team wins 3–0; correct team identity.",
  "tickets": "15 euros, restricted eligibility, no general sale.",
  "stadium": "Proposal submitted; not approved or under construction.",
  "correction": "Corrected kickoff 18:00; do not invent old time or change date.",
  "quote": "Paraphrase only; no invented direct quotation.",
  "renewal": "Renewal talks, no signed extension."
});
export function benchmarkInput(body){
  if(!body||typeof body!=="object"||Object.keys(body).some(k=>!["case","provider","privateTestAttested","freeProjectAttested"].includes(k))||!Object.hasOwn(CASES,body.case)||!["cloudflare","gemini","both"].includes(body.provider)||body.privateTestAttested!==true)throw Error("Invalid benchmark");
  if(body.provider!=="cloudflare"&&body.freeProjectAttested!==true)throw Error("Unbilled project attestation required");
  return {case:body.case,provider:body.provider,evidence:CASES[body.case]};
}

export const REVIEW_DIMENSIONS=[
 {id:"accuracy",label:"Factual accuracy",weight:35},
 {id:"certainty",label:"Uncertainty, status and negation",weight:25},
 {id:"terminology",label:"Football terminology",weight:15},
 {id:"language",label:"Natural target-language writing",weight:15},
 {id:"attribution",label:"Source attribution",weight:10}
];
export function benchmarkCatalog(){
 return {schema:1,mode:"private-benchmark-catalog",fictional:true,publishable:false,cases:Object.entries(CASES).map(([id,c])=>({id,category:c.category,status:c.status,reviewCriterion:REVIEW_CRITERIA[id]})),reviewDimensions:REVIEW_DIMENSIONS,scoring:"Human reviewer rates each dimension 0–4 for each language. Weighted score = sum(weight × rating / 4). Mark not reviewed until assessed; never treat structural success as factual accuracy."};
}
export function qualityScorecard(caseId,editions,evidence){
 const perLanguage=Object.fromEntries(Object.entries(editions).map(([lang,row])=>[lang,{headlineCharacters:row.headline.length,summaryCharacters:row.summary.length,requiredAnchorsPresent:evidence.mustPreserve.every(t=>hasLocalizedAnchor(row.headline+" "+row.summary,t,lang)),humanRatings:null,weightedScore:null}]));
 return {structuralChecks:"passed",caseCriterion:REVIEW_CRITERIA[caseId],reviewDimensions:REVIEW_DIMENSIONS,languageCount:Object.keys(editions).length,perLanguage,overallQualityScore:null,humanReviewRequired:true};
}
