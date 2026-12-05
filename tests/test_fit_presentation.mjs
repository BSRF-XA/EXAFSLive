import assert from 'node:assert/strict';
import {fitStatus} from '../dist/fit-status.mjs';
import {groupInterpretation} from '../dist/fit-interpretation.mjs';
const record={state:{groups:{}},fitConfig:{calibrated_s02:.9},fitMode:'coordination'};
assert.equal(fitStatus(record).state,'idle');
assert.equal(fitStatus({...record,submitting:true}).state,'running');
assert.equal(fitStatus({...record,job:{kind:'fit',status:{status:'running'}}}).title,'Fit in progress');
assert.equal(fitStatus({...record,job:{kind:'fit',status:{status:'running'}},cancelRequested:true}).state,'stopping');
const f={status:'succeeded',converged:true,state:record.state};
assert.equal(fitStatus({...record,fit:f}).state,'complete');
assert.equal(fitStatus({...record,fit:{...f,converged:false,termination:'budget_exhausted'}}).state,'partial');
assert.equal(fitStatus({...record,fit:{...f,status:'cancelled',converged:false}}).state,'stopped');
assert.equal(fitStatus({...record,fitOutcome:{status:'failed'}}).state,'failed');
assert.equal(fitStatus({...record,fit:f,state:{groups:{edited:true}}}).state,'modified');
assert.equal(fitStatus({...record,pendingFit:f}).state,'review');
for(const kind of ['preprocess','model']){
 assert.equal(fitStatus({...record,lastJob:{kind,status:{status:'succeeded'}}}).state,'complete');
 assert.equal(fitStatus({...record,lastJob:{kind,status:{status:'cancelled'}}}).state,'stopped');
 assert.equal(fitStatus({...record,lastJob:{kind,status:{status:'failed'}}}).state,'failed');
}
const groups=[{id:'g1',type:'SS',enabled:true,coordination:8.4,reff:2.5,sigma2:.004},{id:'g2',type:'MS',enabled:true,effective_amplitude:.9,reff:4.5,sigma2:.004}];
const fixed=groupInterpretation({groups,config:{calibrated_s02:.9,s02_basis:'assumed'}});
assert(fixed.includes('8.4')&&fixed.includes('Assumed value')&&fixed.includes('Multiple-scattering paths'));
assert(!fixed.includes('Conditional N')&&!fixed.includes('Unavailable'));
assert(groupInterpretation({groups,config:{}}).includes('Not determined — fix S₀²'));
const msOnly=groupInterpretation({groups:groups.slice(1),config:{}});
assert(msOnly.includes('Amplitude multiplier A')&&msOnly.includes('0.9'));
assert(!msOnly.includes('<th>Coordination number N</th>'));
console.log('Fit presentation: 10 lifecycle states and explicit SS/MS interpretation passed.');
