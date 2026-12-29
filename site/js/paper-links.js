// Source links and screening roles keyed by registry ID, independent of the frozen audit data.
const papers = {
 "001": [
  "https://doi.org/10.3389/fmedt.2026.1780837",
  "Excluded"
 ],
 "002": [
  "https://doi.org/10.4018/joeuc.418738",
  "Survey"
 ],
 "003": [
  "https://doi.org/10.1007/s10278-023-00897-8",
  "Component"
 ],
 "004": [
  "https://doi.org/10.21203/rs.3.rs-7519110/v1",
  "Excluded"
 ],
 "005": [
  "https://doi.org/10.3390/biomedicines13061449",
  "Excluded"
 ],
 "006": [
  "https://doi.org/10.1111/jep.70701",
  "Excluded"
 ],
 "007": [
  "https://doi.org/10.1002/mdr2.70017",
  "Survey"
 ],
 "008": [
  "https://doi.org/10.21203/rs.3.rs-10144988/v1",
  "Component"
 ],
 "009": [
  "https://doi.org/10.48550/arxiv.2512.18908",
  "Component"
 ],
 "010": [
  "https://doi.org/10.3390/biomedinformatics5030039",
  "Excluded"
 ],
 "011": [
  "https://doi.org/10.3390/diagnostics15182295",
  "Survey"
 ],
 "012": [
  "https://doi.org/10.48550/arxiv.2511.05529",
  "Component"
 ],
 "013": [
  "https://doi.org/10.3390/ai6050101",
  "Excluded"
 ],
 "014": [
  "https://doi.org/10.3389/fcvm.2026.1838415",
  "Survey"
 ],
 "015": [
  "https://doi.org/10.48550/arxiv.2511.16625",
  "Component"
 ],
 "016": [
  "https://doi.org/10.1016/j.csbj.2024.07.005",
  "Survey"
 ],
 "017": [
  "https://doi.org/10.3390/app14020632",
  "Excluded"
 ],
 "018": [
  "https://doi.org/10.1007/s11227-022-04453-z",
  "Excluded"
 ],
 "019": [
  "https://doi.org/10.3390/a19050340",
  "Excluded"
 ],
 "020": [
  "https://doi.org/10.3390/a19060466",
  "Excluded"
 ],
 "021": [
  "https://doi.org/10.3390/diagnostics16172813",
  "Core model"
 ],
 "022": [
  "https://doi.org/10.48550/arxiv.2510.00029",
  "Component"
 ],
 "024": [
  "https://doi.org/10.1038/s41467-025-67448-3",
  "Survey"
 ],
 "025": [
  "https://doi.org/10.1109/taffc.2020.2981610",
  "Excluded"
 ],
 "026": [
  "https://doi.org/10.1504/ijhtm.2016.078346",
  "Component"
 ],
 "027": [
  "https://doi.org/10.3389/fphar.2025.1631599",
  "Component"
 ],
 "028": [
  "https://doi.org/10.1017/dap.2025.10030",
  "Excluded"
 ],
 "029": [
  "https://doi.org/10.4103/ijciis.ijciis_116_25",
  "Excluded"
 ],
 "030": [
  "https://doi.org/10.3389/fdgth.2025.1563991",
  "Excluded"
 ],
 "031": [
  "https://doi.org/10.2174/0118741207281491240118060019",
  "Excluded"
 ],
 "032": [
  "https://doi.org/10.1101/2024.09.09.24312995",
  "Component"
 ],
 "033": [
  "https://doi.org/10.1186/s13040-025-00504-2",
  "Core model"
 ],
 "034": [
  "https://doi.org/10.1155/2021/6633806",
  "Excluded"
 ],
 "035": [
  "https://doi.org/10.21203/rs.3.rs-8941934/v1",
  "Excluded"
 ],
 "036": [
  "https://doi.org/10.3390/electronics14071294",
  "Excluded"
 ],
 "037": [
  "https://doi.org/10.3390/jpm16050273",
  "Excluded"
 ],
 "038": [
  "https://doi.org/10.1101/2025.08.07.25333044",
  "Component"
 ],
 "039": [
  "https://doi.org/10.3390/math13213382",
  "Survey"
 ],
 "040": [
  "https://doi.org/10.1186/s40779-025-00608-0",
  "Excluded"
 ],
 "042": [
  "https://doi.org/10.1038/s41598-026-48590-4",
  "Excluded"
 ],
 "043": [
  "https://doi.org/10.18196/jrc.v3i6.16200",
  "Excluded"
 ],
 "044": [
  "https://doi.org/10.48550/arxiv.2510.20952",
  "Core model"
 ],
 "045": [
  "https://doi.org/10.48550/arxiv.2608.02135",
  "Survey"
 ],
 "046": [
  "https://doi.org/10.3390/math14193542",
  "Survey"
 ],
 "047": [
  "https://doi.org/10.1109/access.2019.2941419",
  "Survey"
 ],
 "048": [
  "https://doi.org/10.21203/rs.3.rs-6449815/v1",
  "Excluded"
 ],
 "049": [
  "https://doi.org/10.54254/2755-2721/87/20241515",
  "Excluded"
 ],
 "050": [
  "https://doi.org/10.55454/rcsas.3.09.2023.002",
  "Excluded"
 ],
 "051": [
  "https://doi.org/10.1109/acii.2019.8925520",
  "Excluded"
 ],
 "053": [
  "https://doi.org/10.1609/aaai.v38i21.30403",
  "Component"
 ],
 "054": [
  "https://doi.org/10.3390/a18060337",
  "Excluded"
 ],
 "056": [
  "https://doi.org/10.21203/rs.3.rs-7377133/v1",
  "Excluded"
 ],
 "057": [
  "https://doi.org/10.1016/j.jceh.2025.103183",
  "Survey"
 ],
 "058": [
  "https://doi.org/10.1038/s41598-026-45132-w",
  "Excluded"
 ],
 "059": [
  "https://doi.org/10.48550/arxiv.2602.03215",
  "Core model"
 ],
 "060": [
  "https://doi.org/10.48550/arxiv.2604.21568",
  "Excluded"
 ],
 "062": [
  "https://doi.org/10.3389/fimmu.2026.1746927",
  "Survey"
 ],
 "063": [
  "https://doi.org/10.64898/2026.04.24.26351704",
  "Excluded"
 ],
 "065": [
  "https://doi.org/10.1515/remav-2020-0028",
  "Excluded"
 ],
 "066": [
  "https://doi.org/10.21203/rs.3.rs-9983104/v1",
  "Excluded"
 ],
 "067": [
  "https://doi.org/10.1101/2025.03.14.25323954",
  "Excluded"
 ],
 "068": [
  "https://doi.org/10.48550/arxiv.2606.16561",
  "Excluded"
 ],
 "070": [
  "https://doi.org/10.3390/ai5030074",
  "Survey"
 ],
 "073": [
  "https://doi.org/10.3390/computers15010025",
  "Survey"
 ],
 "074": [
  "https://doi.org/10.1093/bioadv/vbaf045",
  "Component"
 ],
 "075": [
  "https://doi.org/10.52783/jes.2699",
  "Excluded"
 ],
 "076": [
  "https://doi.org/10.3390/eng6090243",
  "Excluded"
 ],
 "077": [
  "https://doi.org/10.1016/j.eng.2020.02.004",
  "Survey"
 ],
 "079": [
  "https://doi.org/10.3390/fi18060298",
  "Excluded"
 ],
 "080": [
  "https://doi.org/10.3390/bioengineering13091034",
  "Excluded"
 ],
 "082": [
  "https://doi.org/10.48550/arxiv.2510.05054",
  "Component"
 ],
 "083": [
  "https://doi.org/10.3390/jcm15207987",
  "Survey"
 ],
 "084": [
  "https://doi.org/10.21203/rs.3.rs-3828707/v1",
  "Excluded"
 ],
 "085": [
  "https://doi.org/10.48550/arxiv.2511.04903",
  "Excluded"
 ],
 "087": [
  "https://doi.org/10.1038/s41598-024-55928-3",
  "Excluded"
 ],
 "088": [
  "https://doi.org/10.21203/rs.3.rs-8390633/v1",
  "Core model"
 ],
 "089": [
  "https://doi.org/10.21203/rs.3.rs-10115658/v1",
  "Excluded"
 ],
 "091": [
  "https://doi.org/10.1038/s41598-026-44167-3",
  "Excluded"
 ],
 "092": [
  "https://doi.org/10.64898/2026.06.01.26354632",
  "Core model"
 ],
 "093": [
  "https://doi.org/10.1016/j.nmni.2026.101843",
  "Survey"
 ],
 "094": [
  "https://doi.org/10.21203/rs.3.rs-10026817/v1",
  "Excluded"
 ],
 "095": [
  "https://doi.org/10.48550/arxiv.2101.03989",
  "Component"
 ],
 "096": [
  "https://doi.org/10.3389/fdgth.2026.1890072",
  "Excluded"
 ],
 "097": [
  "https://doi.org/10.48550/arxiv.2601.08858",
  "Excluded"
 ],
 "098": [
  "https://doi.org/10.1016/j.inffus.2021.05.008",
  "Survey"
 ],
 "099": [
  "https://doi.org/10.3390/app151910792",
  "Excluded"
 ],
 "B001": [
  "https://arxiv.org/abs/2511.14918",
  "Core model"
 ],
 "B002": [
  "https://arxiv.org/abs/2506.19055",
  "Core model"
 ],
 "B003": [
  "https://arxiv.org/abs/2504.13820",
  "Component"
 ],
 "B004": [
  "https://arxiv.org/abs/2608.12904",
  "Core model"
 ],
 "B005": [
  "https://arxiv.org/abs/2606.07775",
  "Component"
 ],
 "B006": [
  "https://arxiv.org/abs/2409.19407",
  "Component"
 ],
 "B007": [
  "https://arxiv.org/abs/2608.09266",
  "Component"
 ],
 "B008": [
  "https://arxiv.org/abs/2602.02603",
  "Component"
 ],
 "B009": [
  "https://arxiv.org/abs/2406.19756",
  "Component"
 ],
 "B010": [
  "https://arxiv.org/abs/2605.10840",
  "Core model"
 ],
 "B011": [
  "https://arxiv.org/abs/2610.27890",
  "Core model"
 ],
 "B012": [
  "https://arxiv.org/abs/2605.23992",
  "Component"
 ],
 "B013": [
  "https://arxiv.org/abs/2512.16577",
  "Core model"
 ],
 "B014": [
  "https://arxiv.org/abs/2508.21580",
  "Core model"
 ],
 "B015": [
  "https://arxiv.org/abs/2610.25333",
  "Core model"
 ],
 "B016": [
  "https://arxiv.org/abs/2610.09194",
  "Component"
 ],
 "B017": [
  "https://arxiv.org/abs/2608.13518",
  "Core model"
 ],
 "B018": [
  "https://arxiv.org/abs/2607.27537",
  "Core model"
 ],
 "B019": [
  "https://arxiv.org/abs/2602.19285",
  "Core model"
 ],
 "B020": [
  "https://arxiv.org/abs/2512.09185",
  "Core model"
 ],
 "B021": [
  "https://arxiv.org/abs/2510.17851",
  "Core model"
 ],
 "B022": [
  "https://arxiv.org/abs/2502.08560",
  "Core model"
 ],
 "B023": [
  "https://arxiv.org/abs/2309.05406",
  "Core model"
 ],
 "B024": [
  "https://arxiv.org/abs/2610.19327",
  "Core model"
 ],
 "B025": [
  "https://arxiv.org/abs/2406.14794",
  "Core model"
 ],
 "B026": [
  "https://arxiv.org/abs/2610.11090",
  "Core model"
 ],
 "B027": [
  "https://arxiv.org/abs/2605.17580",
  "Core model"
 ],
 "B028": [
  "https://arxiv.org/abs/2605.15465",
  "Core model"
 ],
 "B029": [
  "https://arxiv.org/abs/2610.23862",
  "Core model"
 ],
 "B030": [
  "https://arxiv.org/abs/2610.17059",
  "Core model"
 ],
 "B032": [
  "https://arxiv.org/abs/2508.12104",
  "Core model"
 ],
 "B033": [
  "https://arxiv.org/abs/2610.15645",
  "Core model"
 ],
 "B034": [
  "https://arxiv.org/abs/2608.06770",
  "Core model"
 ],
 "B035": [
  "https://arxiv.org/abs/2608.03211",
  "Core model"
 ],
 "B036": [
  "https://arxiv.org/abs/2606.19889",
  "Core model"
 ],
 "B037": [
  "https://arxiv.org/abs/2503.12531",
  "Core model"
 ],
 "B038": [
  "https://arxiv.org/abs/2603.14039",
  "Core model"
 ],
 "B039": [
  "https://arxiv.org/abs/2610.26923",
  "Core model"
 ],
 "B040": [
  "https://arxiv.org/abs/2610.09785",
  "Core model"
 ],
 "B041": [
  "https://arxiv.org/abs/2610.06008",
  "Core model"
 ],
 "B042": [
  "https://arxiv.org/abs/2609.32837",
  "Core model"
 ],
 "B043": [
  "https://arxiv.org/abs/2607.21918",
  "Core model"
 ],
 "B044": [
  "https://arxiv.org/abs/2606.18825",
  "Core model"
 ],
 "B045": [
  "https://arxiv.org/abs/2406.13165",
  "Core model"
 ],
 "B046": [
  "https://arxiv.org/abs/2609.21906",
  "Component"
 ],
 "B047": [
  "https://arxiv.org/abs/2512.23162",
  "Core model"
 ],
 "B048": [
  "https://arxiv.org/abs/2405.17940",
  "Core model"
 ],
 "B049": [
  "https://arxiv.org/abs/2608.18647",
  "Core model"
 ],
 "B050": [
  "https://arxiv.org/abs/2607.27511",
  "Component"
 ],
 "B051": [
  "https://arxiv.org/abs/2604.20151",
  "Core model"
 ],
 "B052": [
  "https://arxiv.org/abs/2508.11200",
  "Core model"
 ],
 "B053": [
  "https://arxiv.org/abs/2602.12373",
  "Core model"
 ],
 "B054": [
  "https://arxiv.org/abs/2609.07719",
  "Component"
 ],
 "B055": [
  "https://arxiv.org/abs/2601.22128",
  "Core model"
 ],
 "B056": [
  "https://arxiv.org/abs/2511.16333",
  "Survey"
 ],
 "B057": [
  "https://arxiv.org/abs/2608.24199",
  "Core model"
 ],
 "B058": [
  "https://arxiv.org/abs/2605.16530",
  "Core model"
 ],
 "B059": [
  "https://arxiv.org/abs/2511.01775",
  "Component"
 ],
 "B060": [
  "https://arxiv.org/abs/2608.11204",
  "Core model"
 ],
 "B061": [
  "https://arxiv.org/abs/2608.01221",
  "Core model"
 ],
 "B062": [
  "https://arxiv.org/abs/2609.09140",
  "Core model"
 ],
 "B063": [
  "https://arxiv.org/abs/2611.09712",
  "Core model"
 ],
 "B064": [
  "https://arxiv.org/abs/2611.08568",
  "Core model"
 ],
 "B065": [
  "https://arxiv.org/abs/2611.05443",
  "Core model"
 ],
 "B066": [
  "https://arxiv.org/abs/2610.38289",
  "Core model"
 ],
 "B067": [
  "https://arxiv.org/abs/2610.33071",
  "Core model"
 ],
 "B068": [
  "https://arxiv.org/abs/2610.33054",
  "Core model"
 ],
 "B069": [
  "https://arxiv.org/abs/2609.32782",
  "Core model"
 ],
 "B070": [
  "https://arxiv.org/abs/2610.09185",
  "Core model"
 ],
 "B071": [
  "https://arxiv.org/abs/2610.07383",
  "Core model"
 ],
 "B072": [
  "https://arxiv.org/abs/2610.06227",
  "Core model"
 ],
 "B073": [
  "https://arxiv.org/abs/2609.39010",
  "Core model"
 ],
 "B074": [
  "https://arxiv.org/abs/2609.36144",
  "Core model"
 ],
 "B075": [
  "https://arxiv.org/abs/2610.40664",
  "Core model"
 ],
 "B076": [
  "https://arxiv.org/abs/2609.14590",
  "Core model"
 ],
 "B077": [
  "https://arxiv.org/abs/2609.34733",
  "Core model"
 ],
 "B078": [
  "https://arxiv.org/abs/2608.20284",
  "Core model"
 ],
 "B079": [
  "https://proceedings.mlr.press/v139/hussain21a.html",
  "Core model"
 ],
 "B080": [
  "https://proceedings.mlr.press/v158/li21a.html",
  "Core model"
 ],
 "B081": [
  "https://doi.org/10.1016/S2589-7500(24)00025-6",
  "Core model"
 ],
 "B082": [
  "https://journals.sagepub.com/doi/10.1177/1932296813514502",
  "Pending"
 ],
 "B083": [
  "https://arxiv.org/abs/2605.04071",
  "Core model"
 ],
 "B084": [
  "https://arxiv.org/abs/2604.13820",
  "Core model"
 ],
 "B085": [
  "https://arxiv.org/abs/2601.17310",
  "Core model"
 ],
 "B086": [
  "https://arxiv.org/abs/2608.14969",
  "Core model"
 ],
 "B087": [
  "https://arxiv.org/abs/2608.13103",
  "Core model"
 ],
 "B088": [
  "https://arxiv.org/abs/2608.03086",
  "Core model"
 ],
 "B089": [
  "https://arxiv.org/abs/2608.01773",
  "Core model"
 ],
 "B090": [
  "https://arxiv.org/abs/2607.16916",
  "Core model"
 ],
 "B091": [
  "https://arxiv.org/abs/2607.13877",
  "Core model"
 ],
 "B092": [
  "https://arxiv.org/abs/2607.08793",
  "Core model"
 ],
 "B093": [
  "https://arxiv.org/abs/2606.25185",
  "Core model"
 ],
 "B094": [
  "https://arxiv.org/abs/2606.22101",
  "Core model"
 ],
 "B095": [
  "https://arxiv.org/abs/2606.18154",
  "Core model"
 ],
 "B096": [
  "https://arxiv.org/abs/2606.17405",
  "Core model"
 ],
 "B097": [
  "https://arxiv.org/abs/2610.04242",
  "Core model"
 ],
 "B098": [
  "https://arxiv.org/abs/2606.09671",
  "Core model"
 ],
 "B099": [
  "https://arxiv.org/abs/2604.27899",
  "Core model"
 ],
 "B100": [
  "https://arxiv.org/abs/2604.22618",
  "Core model"
 ],
 "B101": [
  "https://arxiv.org/abs/2604.18058",
  "Core model"
 ],
 "B102": [
  "https://arxiv.org/abs/2604.02337",
  "Core model"
 ],
 "B103": [
  "https://arxiv.org/abs/2603.24562",
  "Core model"
 ],
 "B104": [
  "https://arxiv.org/abs/2510.16240",
  "Core model"
 ],
 "B105": [
  "https://arxiv.org/abs/2509.25518",
  "Core model"
 ],
 "B106": [
  "https://arxiv.org/abs/2502.07297",
  "Core model"
 ],
 "A01": [
  "https://openaccess.thecvf.com/content/ICCV2025/html/Yang_Medical_World_Model_ICCV_2025_paper.html",
  "Core model"
 ],
 "A02": [
  "https://arxiv.org/abs/2512.08029v3",
  "Core model"
 ],
 "A03": [
  "https://arxiv.org/abs/2602.03569v1",
  "Core model"
 ],
 "A04": [
  "https://arxiv.org/abs/2505.19785v3",
  "Core model"
 ],
 "A05": [
  "https://arxiv.org/abs/2603.07562v1",
  "Core model"
 ],
 "A06": [
  "https://arxiv.org/abs/2605.21963v1",
  "Core model"
 ],
 "A07": [
  "https://arxiv.org/abs/2605.14723v1",
  "Core model"
 ],
 "A08": [
  "https://arxiv.org/abs/2504.13065",
  "Core model"
 ],
 "A09": [
  "https://arxiv.org/abs/2503.02904",
  "Core model"
 ],
 "A10": [
  "https://arxiv.org/abs/2603.13024v1",
  "Core model"
 ],
 "A11": [
  "https://arxiv.org/abs/2611.08392v1",
  "Core model"
 ],
 "A12": [
  "https://proceedings.mlr.press/v252/xiong24a.html",
  "Core model"
 ],
 "A13": [
  "https://proceedings.mlr.press/v162/melnychuk22a.html",
  "Component"
 ],
 "A14": [
  "https://arxiv.org/abs/2504.09846",
  "Excluded"
 ],
 "A15": [
  "https://www.nature.com/articles/s41586-025-09529-3",
  "Pending"
 ],
 "A16": [
  "https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2024.1349595/full",
  "Survey"
 ],
 "A17": [
  "https://arxiv.org/abs/2606.16721v1",
  "Survey"
 ],
 "A18": [
  "https://arxiv.org/abs/2607.25242v3",
  "Survey"
 ],
 "A19": [
  "https://link.springer.com/article/10.1007/s10278-026-02413-0",
  "Pending"
 ],
 "A20": [
  "https://diabetesjournals.org/care/article/26/11/3093/22417/ArchimedesA-trial-validated-model-of-diabetes",
  "Pending"
 ]
};
export function paperSource(id,page){
 const source=papers[id]?.[0];
 if(!source)return '';
 const url=new URL(source);
 if(url.hostname==='arxiv.org'){
  url.pathname=url.pathname.replace('/abs/','/pdf/');
  if(Number.isInteger(Number(page))&&Number(page)>0)url.hash='page='+Number(page);
 }
 if(url.hostname==='proceedings.mlr.press'){
  const stem=url.pathname.split('/').pop().replace('.html','');
  url.pathname=url.pathname.replace(stem+'.html',stem+'/'+stem+'.pdf');
 }
 if(url.hostname==='openaccess.thecvf.com')url.pathname=url.pathname.replace('/html/','/papers/').replace('.html','.pdf');
 return url.href;
}
export function catalogView(data){
 return {...data,records:data.records.map(r=>({...r,screening_role:papers[r.paper_record_id][1],source_url:paperSource(r.paper_record_id),source_link_kind:'source'}))};
}
