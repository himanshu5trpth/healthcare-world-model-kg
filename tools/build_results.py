"""Build AVA v16 chart traces with the wormod environment, from the frozen tables."""
import json, sys
from pathlib import Path
import numpy as np
import pandas as pd

root = Path(__file__).resolve().parents[2]
site = Path(__file__).resolve().parents[1]/'site'
sys.path.insert(0,str(root/'Research Paper Draft/AVA-v16'))
from sims import run_A_sweep, run_B, run_C, run_D, wilson

charts = {}
def read(key):
    path, = (root/'Paper Experiments/results').glob(key+'*.csv')
    return pd.read_csv(path)
def panel(i,title,x,y,*traces,**options):
    charts.setdefault(i,[]).append(dict(title=title,x=x,y=y,traces=traces,**options))
def trace(name,x,y,mode='bar',bounds=None,**kw):
    t=dict(name=name,x=list(x),y=list(y),**kw)
    if mode in ('lines','markers','lines+markers'):
        t.update(type='scatter',mode=mode)
    else: t.update(type=mode)
    if bounds is not None:
        lo,hi=np.array(bounds)
        t['error_y']=dict(type='data',symmetric=False,array=hi-y,arrayminus=y-lo,width=2,thickness=1)
    return t
def heat(name,x,y,z):
    return trace(name,x,y,'heatmap',z=np.array(z),texttemplate='%{z}',showscale=False)
def interval(v):
    m=v.mean()
    h=1.96*v.sem()
    return m-h,m+h

mm=read('CA_record')
ca=read('CA4')
sat=read('CA2')
names=['M1 Adapters','M2 Encoders','M3 Belief','M4 Actions','M5 Dynamics','M6 Rollout','M7 Readout','M8 Planner','M9 Safety','M10 Governance']
mods=mm.filter(regex='^module_').sum()
assert len(mm)==95
panel(3,'Which modules have a corresponding check?','Module','Eligible records (%)',
      trace('Module',names,mods*100/95,bounds=np.array([wilson(k,95) for k in mods]).T*100),
      trace('Equation check',[names[int(k[1:])-1] for k in ca.module],ca.equation_records*100/95,'markers',text=list(ca.equation),marker=dict(symbol='diamond',size=12)))
panel(3,'How quickly do all ten modules appear?','Records','Modules',
      trace('Random order',sat.records,sat.modules_median,'lines',(sat.modules_lo,sat.modules_hi)),
      trace('Publication order',sat.records,sat.modules_chronological,'lines',line=dict(shape='hv')))
panel(3,'How many occur together?','Count per record','Records',*[trace(k,range(11),v.value_counts().reindex(range(11),fill_value=0)) for k,v in [('Modules',mm.n_modules),('Checks',mm.filter(regex='^equation_').sum(axis=1))]])
a=run_A_sweep()
panel(5,'Hidden factor','Treatment dependence','Estimated effect',*[trace(label,a['eta'],np.nanmean(a[key],1),'lines+markers',np.nanpercentile(a[key],[2.5,97.5],axis=1)) for label,key in [('Observed','naive'),('Factor hidden','wm_hidden'),('Factor included','wm_u_in_state')]],trace('True effect',a['eta'],[a['truth']]*len(a['eta']),'lines'))
b=run_B(seed=5)
panel(5,'Compounding error','Rollout step','Error',trace('Mean',b['h'],b['mean'],'lines',(b['lo'],b['hi'])),trace('90th percentile',b['h'],b['q90'],'lines'),trace('Tolerance',[0,40],[.25,.25],'lines'),*[trace(label,[h,h],[0,.7],'lines') for label,h in [('Held out',b['hstar']),('Bound proxy',int((b['bound']<=.25).sum())-1)]])
c=run_C(deg=4,grid_hi=1.0)
labels=['No guard','Support','Penalty','Both']
rng=np.random.default_rng(0)
panel(5,'Planner exploitation','Planner','Mean regret or proportion',trace('Regret',labels,[v['regret'].mean() for v in c.values()],bounds=np.array([np.percentile(rng.choice(v['regret'],(4000,500)).mean(1),[2.5,97.5]) for v in c.values()]).T),trace('Outside support',labels,[v['outside'].mean() for v in c.values()],bounds=np.array([wilson(v['outside'].sum(),500) for v in c.values()]).T))
d=run_D()
panel(5,'Approval flow','Probability of a new result','Dispatch rate',*[trace(label,d,[v['baseline'][k]/20000 for v in d.values()],'lines+markers') for label,k in [('Stale','stale'),('Duplicate','dup')]],trace('Both blocked by rule',d,[0]*len(d),'lines'))
e=read('E5_audit')
u=read('U_record')
assert list(u[e.feature].sum())==list(e.main_k)
panel(6,'Capability levels','Highest capability','Feature',heat('Records',[f'L{i} ({len(g)})' for i,g in u.groupby('level')],e.label,u.groupby('level')[e.feature].sum().T))
def audit(key):
    return trace(key.title(),e.label,e[key+'_k']*100/95,'markers',(e[key+'_lo']*100,e[key+'_hi']*100),text=[f'{v} / 95' for v in e[key+'_k']])
panel(7,'Documented features','Feature','Eligible records (%)',audit('main'),horizontal=True)
panel(7,'Successive requirements','Stage','Records',*[trace(r.rule.title(),['Eligible','Time','+ Action','+ Rollout & drift','+ Calibration'],list(r)[1:]) for r in read('E5_funnel_by').itertuples(index=False)])
panel(8,'How much does coding change the result?','Feature','Eligible records (%)',*[audit(key) for key in ['strict','main','lenient']],horizontal=True)
yr=read('E6')
panel(9,'Publication cohorts','Feature','Cohort (%)',*[trace(label,yr.label,100*yr['k_'+key]/yr['n_'+key],text=[f'{k} / {n}' for k,n in zip(yr['k_'+key],yr['n_'+key])]) for key,label in [('2026','2026'),('le2025','Through 2025')]],horizontal=True)

def horizons(i,title,g,k):
    panel(i,title,'Horizon (steps)','Training sets',*[trace(label,sorted(set(g[k])|set(g.h_cert)),g[key].value_counts().reindex(sorted(set(g[k])|set(g.h_cert)),fill_value=0)) for key,label in [('h_cert','Bound proxy'),(k,'Held out')]])
e2=read('E2_')
horizons(11,'Pendulum horizons',e2,'hstar_q90')
def violations(label,g,keys):
    return trace(label,np.repeat(['None','q90','q95','q90 at 0.2','At h* q90'][:len(keys)],len(g)),g[keys].values.T.flatten()*100,'box',boxpoints='all',jitter=.35,boxmean=True)
panel(11,'Violations among answered steps','Abstention','Violations (%)',violations('Pendulum',e2,['viol_all','viol_answered_q90','viol_answered_q95','viol_answered_q90_tol80','viol_at_hstar_q90']))
for (degree,noise),g in read('E3_planner_s').groupby(['degree','noise']):
    panel(12,f'Degree {degree} · noise {noise:.2f}','Training examples','Mean regret',*[trace(k,v.n,v.regret_mean,'lines+markers',(v.regret_lo,v.regret_hi)) for k,v in g.groupby('planner')],log=True)
ra=read('SA_raw')
def bias(k):
    v=ra[ra.method==k].groupby('eta').estimate
    return trace(k,v.mean().index,v.mean()-(-1.095),'lines+markers',[s+1.095 for s in interval(v)])
panel(13,'Linear world','Treatment dependence','Bias',bias('wm_hidden'),bias('wm_u_in_state'),band=.05)
nl=read('SA_non')
v=(nl.estimate-nl.truth).groupby(nl.method)
panel(13,'Nonlinear world','Estimator','Bias',trace('Bias',v.mean().index,v.mean(),'markers',interval(v)))
sb=read('SB_')
for x,y,label,xl,yl in [('one_step_mean','hstar','One-step error and horizon','One-step error','Held-out steps'),('val_viol_at_hstar','test_viol_at_hstar','Validation and test','Validation violation rate','Test violation rate')]:
    panel(13,label,xl,yl,*[trace(k,g[x],g[y],'markers',text=['Seed '+str(s) for s in g.seed]) for k,g in sb.dropna(subset=[x,y]).groupby('family')])
horizons(14,'FitzHugh–Nagumo horizons',sb[sb.family=='FitzHugh-Nagumo'],'hstar')
panel(14,'Abstention in two families','Abstention','Violations (%)',*[violations(k,g,['viol_all','viol_answered','viol_answered_q95']) for k,g in sb.groupby('family')])
sc=read('SC_planner')
panel(15,'Paired regret across 500 seeds','Both checks (+0.0001)','Unconstrained (+0.0001)',trace('Paired regret',sc['regret_support and penalty']+.0001,sc.regret_unconstrained+.0001,'markers'),trace('Equal regret',[.0001,5],[.0001,5],'lines'),log=True,logX=True)
fr=read('SC_f')
panel(15,'Friedman ranks','Planner','Mean rank',trace('Rank',fr.planner,fr.mean_rank))
o=sc.filter(regex='^outside')
panel(15,'Leaving the support','Planner','Share',trace('Outside',o.columns.str[8:],o.mean(),bounds=np.array([wilson(k,len(sc)) for k in o.sum()]).T))
g=read('U3');g=g[g.subset=='action-conditioned']
panel(16,'Checks among action-conditioned records','Feature','Share (%)',trace('Action-conditioned',g.label,g.k*100/g.n,'markers',(100*g.lo,100*g.hi)),trace('All graded',g.label,e.set_index('feature').loc[g.feature].main_k*100/95,'markers'),trace('Full text',[g[g.feature=='causal.assumptions'].label.iloc[0]],[4/60*100],'markers'),horizontal=True)
v=read('U6')
panel(16,'Checks in the same record','Checks','Records',trace('Observed',v.n_checks,v.observed),trace('Permutation',v.n_checks,v.perm_mean,'markers',(v.perm_lo,v.perm_hi)))
g=read('U5_world_type_h')
worlds=['EHR trajectories','Organ and imaging','Physiology','Procedures and robotics','Other']
panel(17,'World types','Type','Feature',heat('Records',['EHR (28)','Organ (19)','Physiology (15)','Procedures (20)','Other (13)'],g.label,g[worlds]))
g=read('U8_ex');g=g[(g['mode']=='primary')&g.kappa.notna()]
panel(18,'Feature agreement','Feature','Agreement',trace('Cohen κ',g.label,g.kappa,'markers',(g.kappa_lo,g.kappa_hi)),trace('PABAK',g.label,g.pabak,'markers'),horizontal=True)
cf=read('U8_cap')
panel(18,'Capability grades','Canonical','Workbook',heat('Records',list('01234'),list('01234'),cf.iloc[:,1:]))
g=read('CL1')
panel(19,'Readiness','Rung','Records',trace('Records',list(g.label)+['Not reported'],list(g.k)+[95-g.k.sum()]))
g=read('stats_clinical');g=g[g.family=='CL2 bedside markers']
panel(19,'Bedside readiness','Marker','Records (%)',trace('Share',g.estimand.str.split(', share').str[0],g.estimate*100,'markers',(g.ci_low*100,g.ci_high*100)),horizontal=True)
g=read('CL_record').dropna(subset=['readiness'])
panel(19,'Readiness and checks','Rung','Checks',trace('Checks',g.readiness.map(lambda n:f'R{int(n)}' if n<4 else 'R4–6'),g.n_checks,'box',boxpoints='all',jitter=.35))
for family,g in read('CL6_conf').groupby('family',sort=False):
    def curve(k,v):
        values=v.filter(regex='^nb_')
        bounds=None
        if k=='h* q90':
            bounds=np.array([np.quantile(np.random.default_rng(0).choice(values[c].values,(2000,len(v))).mean(1),[.025,.975]) for c in values]).T*100
        return trace(k,values.columns.str[3:].astype(float),values.mean()*100,'lines',bounds)
    panel(20,family,'Escalation threshold','Net benefit per 100',*[curve(k,v) for k,v in g.groupby('rule')])
panel(20,'Wrong direction of effect','Treatment dependence','Datasets (%)',*[trace(k,v.eta,v.rate*100,'lines+markers',(v.lo*100,v.hi*100)) for k,v in read('CL7').groupby('method')])
g=read('CL8')
panel(20,'Delay per stale dispatch prevented','New result probability','Delay',trace('Delay',g.p,g.delay_per_prevented,'lines+markers',(g.extra_delay/g.hi,g.extra_delay/g.lo)))
art=read('E16')
models=[k.split('/')[-1]+(' (excluded)' if not incl else '') for k,incl in zip(art.model_id,art.in_panel)]
# Rounded cell labels from v16 Figure 21.
pct=np.full((25,9),100)
pct[5]=[33,0,0,0,0,0,33,33,0]
pct[17,[1,5]]=98
pct[21,5]=98
panel(21,'Answered by section (rounded)','Section','Model',heat('Answered (%)',list('ABCDEFGH')+['V1–5'],models,pct))
panel(21,'Answer sources','Model','Cells of 246',*[trace(k,models,art[k]) for k in ['strict','normalized','recovered','repaired','missing']],stack=True,horizontal=True)
g=read('E10')
assert len(g)==24
keys=['A_correct','C_correct','D_match']
v=g[keys].sum()
panel(22,'Keyed items','Section','Share correct',trace('Models',np.repeat(['A','C','D'],24),g[keys].values.T.flatten()/24,'markers',text=list(g.model)*3),trace('Pooled',list('ACD'),v/576,'markers',np.array([wilson(k,576) for k in v]).T,marker=dict(symbol='diamond',size=14)))
g=read('E13')
panel(22,'Seeded defects','Variant','Share',trace('Flagged',g.variant,g.rate,bounds=(g.ci_low,g.ci_high)),trace('Located',g.variant[1:],g.loc_rate[1:],bounds=(g.loc_ci_low[1:],g.loc_ci_high[1:])),trace('Baseline',g.variant[1:],g.base_at_stage[1:],'markers'))
g=read('E12')
panel(22,'Agreement by section','Section','Krippendorff α',trace('First replicate',g.section,g.alpha_rep1,'markers',(g.ci_low,g.ci_high)),*[trace(k,g.section,g[k],'markers') for k in ['alpha_rep2','alpha_rep3','loo_min','loo_max']])
g=read('E14')
panel(22,'Test–retest','Section','Identical share',trace('Model',g.section,g.identical,'box',boxpoints='all',jitter=.35,text=list(g.model)))
out=site/'data/results'
out.mkdir(exist_ok=True)
def write(name,obj):
    (out/name).write_text(json.dumps(json.loads(json.dumps(obj,default=lambda v:np.asarray(v).tolist()),parse_constant=lambda _:None),allow_nan=False,separators=(',',':')),encoding='utf8')
write('charts.json',charts)
datasets={}
for title,file in [('Papers','papers_flat'),('Horizon trials','trajectory_200')]:
    df=pd.read_csv(site/f'data/analysis/{file}.csv',dtype={'paper_record_id':str})
    datasets[title]=json.loads(df.to_json(orient='records'))
write('builder.json',datasets)
print(len(charts),sum(map(len,charts.values())))
