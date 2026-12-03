import assert from 'node:assert/strict';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Exercise the same component without a window or document.
const base=dirname(fileURLToPath(import.meta.url));
const result=await build({absWorkingDir:base,entryPoints:['shortcut-guide.jsx'],bundle:true,
  platform:'node',format:'cjs',write:false,jsx:'automatic',external:['react','react-dom','react-native-web'],
  alias:{'react-native':'react-native-web'}});
const mod={exports:{}};
new Function('module','exports','require',result.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url));
const html=renderToStaticMarkup(React.createElement(mod.exports.ShortcutGuide,{
  language:'ar',commands:[{label:'تحريك',command:'pan',keys:'H'}],
  colors:{text:'#182d38',muted:'#4d6572',line:'#d4dfe3',accent:'#006854',surface:'#fff'},
  onRun:()=>{},onReady:()=>{}
}));
assert.match(html,/ابحث عن أداة أو اختصار/);
assert.match(html,/تحريك/);
assert.match(html,/dir="rtl"/);
