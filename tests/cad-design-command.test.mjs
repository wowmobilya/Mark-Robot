import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,createCatalogPart} from '../cad-parts-catalog.mjs';
import {resolveDesignCommand} from '../cad-design-command.mjs';

test('scoped written requests preserve the selected category for every localized part',()=>{
  for(const entry of catalog){
    for(const [language,name] of Object.entries(entry.name)){
      const choices=resolveDesignCommand(name+' 60 × 40 × 2 cm',entry.group);
      assert.ok(choices.every(choice=>choice.entry.group===entry.group));
      const chosen=choices.find(choice=>choice.entry.id===entry.id);
      assert.ok(chosen,entry.id+'/'+language);
      assert.deepEqual([chosen.entry.width,chosen.entry.height,chosen.entry.thickness],[600,400,20]);
      const drawing=createCatalogPart(entry.id,chosen.entry,language);
      assert.equal(drawing.thickness,20);
      assert.equal(drawing.name,name);
    }
  }
});

test('decimal and mixed explicit units scale correctly and omitted thickness keeps stock thickness',()=>{
  const [choice]=resolveDesignCommand('Dessine une tablette réglable 60,5 cm × 410 mm','storage');
  assert.deepEqual([choice.entry.width,choice.entry.height,choice.entry.thickness],[605,410,18]);
  const [arabic]=resolveDesignCommand('ارسم قاعدة المقعد بمقاس ٥٩ × ٥٥ × ١٫٥ سم','seating');
  assert.equal(arabic.entry.thickness,15);
  assert.equal(catalog.find(entry=>entry.id==='shelf-board').width,760);
});

test('layouts only resolve for seating and unsupported constraints require clarification',()=>{
  assert.deepEqual(resolveDesignCommand('صمم طقم كنب ٤ ٣ ٢ ١','seating'),[{kind:'sofaSet',preset:'4321'}]);
  assert.deepEqual(resolveDesignCommand('sofa set 3+3+2+1','tables'),[]);
  for(const prompt of ['seat deck 40 cm x 22','seat deck 0 x 20','seat deck 120001 x 70','seat deck 50 x 40 purple','seat deck 50 in x 20 in','sofa set 4+3+2+1 walnut']){
    assert.deepEqual(resolveDesignCommand(prompt,'seating'),[],prompt);
  }
  assert.deepEqual(resolveDesignCommand('shelf board','unknown'),[]);
});

test('furniture requests return scoped editable template dimensions without combining independent pieces',()=>{
  const example=resolveDesignCommand('صمم درسوار جوزي بعرض ١٤٠ سم وارتفاع ٩٠ سم');
  assert.deepEqual(resolveDesignCommand('درسوار جوزي على شكل U طول 140 سم ارتفاع 90'),example);
  assert.deepEqual(example,[{kind:'template',key:'entryConsole',dimensions:{width:1400,height:900}}]);
  assert.deepEqual(resolveDesignCommand('مراية مستقلة ٩٦ × ١٠٥ سم'),[{kind:'template',key:'wallMirror',dimensions:{width:960,mirrorHeight:1050}}]);
  assert.deepEqual(resolveDesignCommand('coffee table 110 × 55 × 42 cm','tables'),[{kind:'template',key:'coffeeTable',dimensions:{width:1100,depth:550,height:420}}]);
  assert.equal(resolveDesignCommand('طاولة جانبية','tables')[0].key,'sideTable');
  assert.deepEqual(resolveDesignCommand('درسوار مع مرآة'),[]);
  assert.deepEqual(resolveDesignCommand('mirror width 1401 mm'),[]);
  assert.deepEqual(resolveDesignCommand('wall mirror','beds'),[]);
});

test('sofa sets share the editor’s registry for compact and localized seat counts',()=>{
  for(const [prompt,preset] of [['طقم كنب ٢ + ٢ + ١','221'],['۲ ۲ ۱ ۱','2211'],['طقم كنب ٣٣١١','3311'],
    ['331','331'],['sofa 3 + 2 + 1','321'],['طقم كنب ٣٢١١','3211'],['كرسي مفرد','1']]){
    assert.deepEqual(resolveDesignCommand(prompt,'seating'),[{kind:'sofaSet',preset}]);
  }
  for(const value of ['٢ + + ١','411','14','طقم كنب ٠'])assert.deepEqual(resolveDesignCommand(value,'seating'),[]);
});
