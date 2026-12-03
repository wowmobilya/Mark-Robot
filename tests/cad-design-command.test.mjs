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
