// Dev-only (#perfil-ascensao): a full-screen profile dressed with a god's Ascensão rewards (cover, framed avatar, name style).
import { useState } from 'react';
import StyledName from '../../components/account/StyledName';
import { profileAvatar, profileCoverStyle } from '../../components/account/ProfileLook';
import { ASCENSAO_GODS, ascensaoKey } from '@shared/game/ascensaoCatalog';

export default function AscensaoProfilePreviewPage() {
  const [godId, setGodId] = useState(() => new URLSearchParams(location.search).get('deus') ?? 'zeus');
  const god = ASCENSAO_GODS.find(item => item.id === godId) ?? ASCENSAO_GODS[0];
  const key = ascensaoKey(god.id);
  return (
    <div className="relative flex min-h-screen flex-col" style={profileCoverStyle(key, null, false)}>
      <div className="flex flex-wrap gap-1 bg-black/60 p-2">
        {ASCENSAO_GODS.map(item => <button key={item.id} type="button" onClick={() => setGodId(item.id)} className="rounded px-2 py-1 text-xs font-bold text-white" style={{ background: item.id === god.id ? item.color : '#222' }}>{item.id}</button>)}
      </div>
      <div className="my-auto flex flex-col items-center gap-6 p-8">
        {profileAvatar(null, 'preview', 'Teste', 'none', key, 'size-56')}
        <h1 className="font-ui text-6xl font-bold text-white"><StyledName name="Teste" styleKey={key} /></h1>
      </div>
    </div>
  );
}
