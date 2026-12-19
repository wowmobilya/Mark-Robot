const test=require('node:test');
const assert=require('node:assert/strict');
const {parse,isTeamInvitation}=require('../owner-invite');
const {randomUUID,randomBytes}=require('node:crypto');
test('native team scanner accepts only the two exact HTTPS invitation routes',()=>{
  const token=randomBytes(32).toString('hex');
  for(const prefix of ['https://apps.wowfurniture.com.tr/team/#','https://markrobot.wowfurniture.com.tr/wow/team/#']){
    const link=prefix+token;
    assert.equal(isTeamInvitation(link),true);
    for(const invalid of [null,link+'a',link.slice(0,-1),prefix+'F'.repeat(64),link+'#',link+'\n',
      link.replace('https:','http:'),link.replace('.tr/','.tr.invalid/'),link.replace('.tr/','.tr:443/'),
      link.replace('/team/','/team/%2e/'),link.replace('#','?app=chat#'),
      'https://markrobot.wowfurniture.com.tr/team/#'+token,'https://apps.wowfurniture.com.tr/wow/team/#'+token])
      assert.equal(isTeamInvitation(invalid),false);
  }
});
test('owner scanner only opens canonical WOW owner invitations under the current installation',()=>{
  const base='https://wow.example/Mark-Robot/',id=randomUUID(),hash='#invite='+randomBytes(32).toString('hex');
  const link=base+'platform/?setup='+id+hash;
  assert.equal(parse(link,base),link);
  assert.equal(parse(link.replace('platform/?','platform/index.html?'),base),link);
  for(const bad of [link.replace('wow.example','other.example'),link.replace('wow.example','user@wow.example'),
    link.replace('Mark-Robot/',''),link.replace('platform/','files/'),link.replace('?setup','?next=/&setup'),
    link.replace(id,'wrong'),link.slice(0,-1),link+'&x',link.replace('https:','http:'),'javascript:alert(1)']){
    assert.equal(parse(bad,base),null);
  }
});

const {classify,companyLink}=require('../owner-invite');
const {readLink,readPairing}=require('../company-join');
test('classifies only the four installation routes with their exact proof and workspace',()=>{
  const base='https://fixture.test/app/',workspace=randomUUID(),userId=randomUUID(),request=randomUUID();
  const proof={tokenHash:randomBytes(32).toString('hex'),workspaceId:workspace,userId};
  const encode=value=>Buffer.from(value).toString('base64url');
  const account=base+'?wf-cloud=employee&workspace='+workspace;
  const device=account+'#wf-device-pair=',json=JSON.stringify(proof);
  const values={
    owner:base+'platform/?setup='+workspace+'#invite='+randomBytes(32).toString('hex'),
    company:companyLink(base,workspace),review:companyLink(base,workspace,request),device:device+encode(json)
  };
  for(const [type,value] of Object.entries(values)){
    assert.deepEqual(classify(value,base),{type,workspace,url:value});
    for(const bad of [value.replace('fixture.test','foreign.test'),value.replace('/app/','/app2/'),
      value.replace('https://','https://n@'),value.replace('?','?next=x&')])assert.equal(classify(bad,base),null);
    for(const other of Object.keys(values))assert.equal(readLink(value,base,other),type===other?value:null);
  }
  assert.equal(readPairing(values.device,base),values.device);
  const reordered=base+'?join=1&workspace='+workspace+'&wf-cloud=employee';
  assert.equal(classify(reordered,base).url,values.company);
  for(const bad of [
    values.company+'#',values.company+'#settings',values.company+'&join=1',values.company+'&reviewJoin='+request,
    values.company+'#invite='+'1'.repeat(64),values.review.replace('#settings','#wf-device-pair='+encode(json)),
    values.owner.replace('?setup=','?%73etup='),values.owner+'&join=1',
    device+'eA',device+'a',device+'x'.repeat(2049),device+encode(JSON.stringify({...proof,workspaceId:randomUUID()})),
    device+encode(JSON.stringify({...proof,tokenHash:'invalid'})),device+encode(JSON.stringify({...proof,userId:null})),
    device+encode(JSON.stringify({...proof,role:'owner'})),device+encode('{"userId":"other",'+json.slice(1)),
    device.replace('employee','owner')+encode(json),device.replace('#','&join=1#')+encode(json)
  ])assert.equal(classify(bad,base),null);
  assert.equal(readLink(values.company,base,'company',randomUUID()),null);
});

test('WOW CHAT accepts canonical company codes without escaping the chat or accepting review links',()=>{
  const home='https://markrobot.wowfurniture.com.tr/',chat=home+'chat/',workspace=randomUUID();
  const login=home+'?wf-cloud=employee&workspace='+workspace;
  const proof=Buffer.from(JSON.stringify({tokenHash:randomBytes(32).toString('hex'),workspaceId:workspace,userId:randomUUID()})).toString('base64url');
  for(const raw of [login,companyLink(home,workspace),login+'#wf-device-pair='+proof]){
    assert.equal(classify(raw,chat).url,raw.replace(home,chat));
    assert.equal(classify(raw,home).url,raw);
    assert.equal(classify(raw.replace(home,'https://invalid.example/'),chat),null);
    assert.equal(classify(raw.replace('?','?extra=x&'),chat),null);
  }
  assert.equal(classify(companyLink(home,workspace,randomUUID()),chat),null);
});

test('the chat reader routes actual owner invitations to the platform and recognizes company dashboard links',()=>{
  const home='https://markrobot.wowfurniture.com.tr/',chat=home+'chat/',id=randomUUID();
  const invitation=home+'platform/?setup='+id+'#invite='+randomBytes(32).toString('hex');
  const login=home+'?wf-cloud=employee&workspace='+id;
  for(const raw of [invitation,invitation.replace('/?setup','/index.html?setup'),invitation.replace('markrobot.','galeri.')])
    assert.deepEqual(classify(raw,chat),{type:'owner',workspace:id,url:invitation});
  assert.deepEqual(classify(login+'#dashboard',chat),{type:'login',workspace:id,url:login.replace(home,chat)});
  for(const raw of [invitation.replace(home,chat),invitation.replace(home,'https://elsewhere.test/'),invitation.replace('?','?next=x&'),
      companyLink(chat,id,randomUUID()),login+'#settings',login+'&join=1#dashboard',home+'?wf-cloud=employee#dashboard'])
    assert.equal(classify(raw,chat),null);
});
