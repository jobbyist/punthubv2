export type ServiceState = "online" | "maintenance" | "offline";
export const SERVICE_STATUS_CATALOGUE = [
{key:"platform",name:"Puntr Platform",category:"Core",table:"profiles"},
{key:"pfie",name:"PFIE Intelligence Engine",category:"Data & intelligence",table:"pfie_learning_runs"},
{key:"fixtures",name:"Fixtures",category:"Data & intelligence",table:"fixtures"},
{key:"results",name:"Results & settlement",category:"Data & intelligence",table:"results"},
{key:"standings",name:"Standings & tables",category:"Data & intelligence",table:"standings"},
{key:"leaderboards",name:"Leaderboards",category:"Community",table:"profiles"},
{key:"duels",name:"Head-to-head duels",category:"Community",table:"duels"},
{key:"pro",name:"Puntr Pro",category:"Accounts & billing",table:"user_entitlements"},
{key:"wallet",name:"PAYG wallet & credits",category:"Accounts & billing",table:"credit_ledger"},
{key:"payments",name:"Payments",category:"Accounts & billing",table:"payment_transactions"},
{key:"puntpoints",name:"PuntPoints & rewards",category:"Community",table:"puntpoints_ledger"},
{key:"punt-ai",name:"PUNT AI",category:"Data & intelligence",table:"pfie_learning_runs"},
{key:"odds-pre-match",name:"Pre-match odds",category:"Data & intelligence",table:null,comingSoon:true},
{key:"odds-in-play",name:"In-play odds",category:"Data & intelligence",table:null,comingSoon:true},
{key:"odds-comparison",name:"Odds comparison",category:"Data & intelligence",table:null,comingSoon:true},
{key:"match-stats",name:"Match statistics",category:"Data & intelligence",table:null,comingSoon:true},
{key:"live-scores",name:"Live scores",category:"Data & intelligence",table:null,comingSoon:true},
{key:"newsroom",name:"Newsroom",category:"Content",table:"newsroom_articles"}
] as const;