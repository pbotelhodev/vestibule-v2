const {test}=require('node:test');
const assert=require('node:assert/strict');
const {formatReferenceText}=require('../src/services/formatReferenceText');
test('removes exact repeated reference title followed by colon or newline',()=>{
 assert.equal(formatReferenceText('A vida no Brasil','A vida no Brasil:\n\nTexto de apoio.'),'Texto de apoio.');
 assert.equal(formatReferenceText('A vida no Brasil','A vida no Brasil\n\nTexto de apoio.'),'Texto de apoio.');
 assert.equal(formatReferenceText('A vida no Brasil','A vida no Brasil é complexa.'),'A vida no Brasil é complexa.');
 assert.equal(formatReferenceText('A vida no Brasil','A vida no Brasil'),'A vida no Brasil');
});
test('preserves all non-whitespace characters outside duplicate heading',()=>{
 const text='Texto I - O primeiro trecho. Texto II - O segundo trecho.';
 const out=formatReferenceText('Textos de referência',text);
 assert.equal(out.replace(/\s/g,''),text.replace(/\s/g,''));
 assert.match(out,/\n\nTexto II/);
});