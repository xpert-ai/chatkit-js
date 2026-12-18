import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { createResourceCardContent, parseResourceCard, readResourceSurface } from '@xpert-ai/chatkit-types';
import { MessageResourceCards } from './index';
import { groupDisplays } from '../../../group/group-display';

function fixture(label = '5500.00', namespace = 'public') {
  return {
    title: 'Ledger',
    resource: { namespace, type: namespace === 'public' ? 'summary' : 'observation', id: 'record' },
    open: { target: 'workbench.view', viewKey: 'ledger' },
    content: [{kind:'fields',fields:[{label:'fallback',value:'legacy'}]}],
    presentation: {
      kind: 'a2ui', version: '0.8',
      messages: [
        { surfaceUpdate: { surfaceId:'local', components:[{id:'line',component:{Text:{text:{path:'/balance'}}}}] } },
        { dataModelUpdate:{ surfaceId:'local',contents:[{key:'balance', valueString:label}]} },
        { beginRendering:{surfaceId:'local',root:'line'} }
      ]
    }
  };
}
function show(raw:object) {
  const card=parseResourceCard(raw);
  if(!card) throw new Error('Expected a basic card');
  return <MessageResourceCards message={{id:'reply',type:'assistant',content:[createResourceCardContent(card)]}} />;
}
describe('read-only resource surface',()=>{
  it('isolates local IDs and renders plain text once, never a URL, action or markdown',()=>{
    const value='[open](https://example.org) <img src=x>';
    const {container,unmount}=render(<>{show(fixture(value))}{show(fixture())}</>);
    expect(screen.getAllByText(value)).toHaveLength(1);
    expect(screen.getAllByText('5500.00')).toHaveLength(1);
    expect(container.querySelector('img,a,form')).toBeNull();
    expect(screen.queryByText('legacy')).toBeNull();
    unmount();
    expect(container.childElementCount).toBe(0);
  });
  it('preserves only public snapshots in group history',()=>{
    const display=['inventory','public'].map(ns=>({type:'resource_card',data:fixture('safe',ns)}));
    const result=groupDisplays({display});
    expect(result).toHaveLength(1);
    expect(JSON.stringify(result)).toContain('safe');
    expect(JSON.stringify(result)).not.toContain('inventory');
  });
  it.each([
    {Button:{action:{name:'post'}}},{Image:{url:'https://example.org'}},
    {Text:{text:{path:'/missing'}}},{Text:{text:{path:'/__proto__'}}},
    {Row:{children:{explicitList:['line']}}}
  ])('drops the entire invalid surface and preserves the legacy fields',component=>{
    const p=fixture();
    const first=p.presentation.messages[0].surfaceUpdate!;
    Object.assign(first.components[0],{component});
    expect(parseResourceCard(p)?.presentation).toBeUndefined();
    render(show(p));
    expect(screen.getByText('legacy')).toBeDefined();
  });
  it('rejects mixed surfaces, unknown versions, duplicate nodes and oversized inputs',()=>{
    const p=fixture().presentation;
    expect(readResourceSurface({...p,version:'0.9'})).toBeNull();
    expect(readResourceSurface(fixture('账'.repeat(11500)).presentation)).toBeNull();
    p.messages[2].beginRendering!.surfaceId='alien';
    expect(readResourceSurface(p)).toBeNull();
    p.messages[2].beginRendering!.surfaceId='local';
    const items=p.messages[0].surfaceUpdate!.components;
    items.push(items[0]);
    expect(readResourceSurface(p)).toBeNull();
  });
});
