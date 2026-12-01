const test = require('node:test');
const assert = require('node:assert/strict');
const {join, withdrawRow} = require('./join.js');

test('a full join can change provenance while preserving output cardinality', () => {
  const plants=[['Basil','A'],['Dill','B'],['Thyme','A'],['Sorrel','C']];
  const beds=[['Kitchen','A'],['Court','B'],['North','D']];
  const result=withdrawRow(plants,beds,'full','right',0);
  assert.deepEqual([result.before,result.after],[5,5]);
  assert.deepEqual(result.lost,[{left:0,right:0},{left:2,right:0}]);
  assert.deepEqual(result.gained,[{left:0,right:null},{left:2,right:null}]);
  assert.equal(beds.length,3);
});

test('all join modes retain identical source labels as distinct row IDs', () => {
  const plants=[['X','K'],['X','K'],['X',null]];
  const beds=[['Y','K'],['Y',null]];
  for(const type of ['inner','left','right','full']){
    const result=withdrawRow(plants,beds,type,'left',0);
    assert.deepEqual(result.lost,[{left:0,right:0}]);
    assert.deepEqual(result.gained,[]);
    assert.equal(result.after,join(plants.slice(1),beds,type).length);
  }
});

test('preserving an empty side and removing a NULL-key unmatched row', () => {
  assert.deepEqual(withdrawRow([],[['Y',null]],'full','right',0),
    {before:1,after:0,lost:[{left:null,right:0}],gained:[]});
  assert.throws(()=>withdrawRow([],[],'inner','right',0));
});
