import {assessFactoryPart} from './bedroom-factory-fit.mjs?v=593';

// A recommendation concerns this part only. The workshop's inventory and saved
// assignments carry separate semantics and must never be inferred from the catalogue.
export function recommendFactoryMachine(stationId,card,candidateModels=[]) {
  const assessments=[];
  for(const machine of candidateModels){
    const assessment=assessFactoryPart(stationId,machine,card);
    if(assessment.status==='within')return {machine,assessment};
    if(assessment.status!=='na')assessments.push(assessment);
  }
  if(!assessments.length)return {machine:'',assessment:{status:'na',reasons:[],source:''}};
  const pending=assessments.filter(item=>item.status==='unverified');
  const relevant=pending.length?pending:assessments;
  const reasons=relevant[0].reasons.filter(reason=>relevant.every(item=>item.reasons.includes(reason)));
  const source=relevant.every(item=>item.source===relevant[0].source)?relevant[0].source:'';
  return {machine:'',assessment:{status:pending.length?'unverified':'outside',reasons,source}};
}
