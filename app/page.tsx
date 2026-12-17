'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Campanha, Corrida } from '@/lib/campanha';
import { Login } from '@/components/Login';
import { TrocarSenha } from '@/components/TrocarSenha';
import { Painel } from '@/components/Painel';

type Estado =
  | { tela: 'carregando' }
  | { tela: 'login'; aviso?: string }
  | { tela: 'trocar_senha'; cpf: string }
  | { tela: 'painel'; dados: Extract<Campanha, { trocar_senha: false }> }
  | { tela: 'erro'; mensagem: string };

function cpfDaSessao(s: Session): string {
  return (s.user.email ?? '').split('@')[0];
}

export default function Pagina() {
  const [estado, setEstado] = useState<Estado>({ tela: 'carregando' });

  const carregar = useCallback(async (sessao: Session | null) => {
    if (!sessao) {
      setEstado({ tela: 'login' });
      return;
    }
    const { data, error } = await supabase.rpc('taxa_zero_minha_campanha');
    if (error) {
      if (error.message.includes('nao_cadastrado')) {
        await supabase.auth.signOut();
        setEstado({ tela: 'login', aviso: 'Seu CPF não está cadastrado na campanha. Fale com o suporte da Showfair.' });
        return;
      }
      setEstado({ tela: 'erro', mensagem: 'Não conseguimos carregar seus dados agora. Tente de novo em alguns minutos.' });
      return;
    }
    const c = data as Campanha;
    if (c.trocar_senha) setEstado({ tela: 'trocar_senha', cpf: cpfDaSessao(sessao) });
    else setEstado({ tela: 'painel', dados: c });
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => carregar(data.session));
    const { data } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (evento === 'SIGNED_OUT') setEstado({ tela: 'login' });
      if (evento === 'SIGNED_IN') carregar(sessao);
    });
    return () => data.subscription.unsubscribe();
  }, [carregar]);

  const buscarCorridas = useCallback(async (semana: string) => {
    const { data, error } = await supabase.rpc('taxa_zero_minhas_corridas', { p_semana: semana });
    if (error) throw error;
    return data as Corrida[];
  }, []);

  const sair = () => supabase.auth.signOut();
  const recarregar = async () => carregar((await supabase.auth.getSession()).data.session);

  return (
    <main className="pagina">
      <header className="topo">
        <div className="marca">
          showfair <span>· Taxa Zero</span>
        </div>
        {(estado.tela === 'painel' || estado.tela === 'trocar_senha') && (
          <button className="link" onClick={sair}>
            Sair
          </button>
        )}
      </header>

      {estado.tela === 'carregando' && <p className="secundario centro">Carregando…</p>}
      {estado.tela === 'login' && <Login aviso={estado.aviso} />}
      {estado.tela === 'trocar_senha' && <TrocarSenha cpf={estado.cpf} aoConcluir={recarregar} />}
      {estado.tela === 'painel' && <Painel dados={estado.dados} buscarCorridas={buscarCorridas} />}
      {estado.tela === 'erro' && (
        <div className="card">
          <p className="erro">{estado.mensagem}</p>
          <button className="botao" onClick={recarregar}>
            Tentar de novo
          </button>
        </div>
      )}
    </main>
  );
}
