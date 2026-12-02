"use strict";
importScripts("./tools.js","../step-browser.js","./export-archive.js");
onmessage=e=>{
  try{const blob=DesignerOfflineExport(e.data,progress=>postMessage({progress}));postMessage({blob});}
  catch(e){postMessage({error:e.message||"تعذّر إنشاء الملفات."});}
};
