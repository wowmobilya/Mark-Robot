import {authorizedRelay} from './chat.mjs';

// Never issue relay credentials on a role claim from a client. Both sides use
// the same signed-in RPC authorization and the same configured TURN provider.
export function withContactRelay(actions,config) {
  const result={...actions};
  for(const key of ['founder.call.ice','platform.founder.call.ice']){
    const authorize=actions[key];
    if(typeof authorize!=='function')throw Error('Missing contact access check');
    result[key]=async context=>{
      const contact=await authorize(context);
      if(!contact?.workspaceId || !context.actor?.userId)throw Error('Invalid contact access');
      return {...contact,...await authorizedRelay(context.actor,config)};
    };
  }
  return result;
}
