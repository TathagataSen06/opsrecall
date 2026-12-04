// The desk covers a small catalog. Unrecognized names must be resolved before retrieval.
const queryWords = new Set(`a about according active actually after ago all am an and answer answerable any approx
approximately apr april are around as ask assume assuming at aug august authoritative available
back based basis been before both by call called calls can change changed changes chat checkout
clock confirm confirmed confirms conflict conflicting conflicts consumer consumers contradict
contradicted contradicts controller corroborates could current currently dec december depend
depended dependencies dependency dependent dependents depends deployed deployment deployments did
do does downstream downtime during earlier effective end entry env environment environments
evidence execute executed executing explain feb february for from give had happen happened has
have here historical history how i if imagine in incident information inspect inspection instance
instead interpreter inventory is it its jan january jul july jun june knew know knowledge known
last latest like listed log logs looked looking machine mar march may me might minute my node nov
november now observation observations observed oct october of on oncall only operational or
original our outage part payment payments per period please previous prior prod production proof
py python ran really reason record recorded records release report reported reporting reports
retrieval retrieve right rollback rolled run running runs runtime runtimes s same saw say saying
scanned see seen selected sep sept september service services settlement-worker should show since
snapshot source sources stage staging start started state still support supported supports
suppose system team tell than that the their then there this ticket time timestamp to today
tomorrow trace until up upstream us use used uses using utc valid verify version versions was we
web-store were what when where which who why will with would yesterday`.split(/\s+/));
export function unknownScope(text) {
 const lowercase=text.toLowerCase();
 const namedScope=[];
 const grammar=new Set('a an the our this that my its we it team service services system incident outage evidence environment production prod staging stage payments payment checkout python runtime version at on utc what which date time yesterday today tomorrow december january february march april may june july august september october november'.split(' '));
 for(const pattern of [/\b(?:service|environment|namespace|cluster)\s+(?:named|called)\s+([a-z][\w-]*)/g,/\b(?:what|which)\s+(?:python\s+)?(?:runtime|version|interpreter)\s+(?:was|did|is|does)\s+([a-z][\w-]*)\s+(?:using|running|use|run)\b/g]){
  for(const m of lowercase.matchAll(pattern))if(!grammar.has(m[1]))namedScope.push(m[1]);
 }
 const words=lowercase.replace(/(\d)(?:st|nd|rd|th)\b/g,'$1').replace(/\bev[- ]?\d+\b/g,' ').match(/[a-z][a-z0-9_-]*/g)||[];
 return [...new Set([...words.filter(w=>!queryWords.has(w)),...namedScope])];
}
export function speculative(text) {
 return /\b(?:what[- ]if|hypothetic\w*|suppos(?:e|ing)|imagin(?:e|ing)|assum(?:e|ing)|let.s assume|counterfactual|pretend)\b|(?:^|[,.?!:]\s*)if\s|\b(?:what|how)\s+(?:would|might)\b|\b(?:could|might|may)\b.{0,90}?\b(?:have|been|started|instead)\b|\b(?:would|had)\b.{0,75}\b(?:instead|if)\b/i.test(text);
}
export function ageText(minutes) {
 if(minutes<60)return minutes+' min';
 if(minutes<1440)return Math.floor(minutes/60)+' h'+(minutes%60?' '+minutes%60+' min':'');
 return Math.floor(minutes/1440)+' d'+(Math.floor(minutes%1440/60)?' '+Math.floor(minutes%1440/60)+' h':'');
}
