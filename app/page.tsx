'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Campanha, Corrida, Dados } from '@/lib/campanha';
import { Login } from '@/components/Login';
import { TrocarSenha } from '@/components/TrocarSenha';
import { Termo } from '@/components/Termo';
import { Painel } from '@/components/Painel';

type Estado =
  | { tela: 'carregando' }
  | { tela: 'login'; aviso?: string }
  | { tela: 'trocar_senha'; cpf: string }
  | { tela: 'termo'; dados: Dados }
  | { tela: 'painel'; dados: Dados }
  | { tela: 'erro'; mensagem: string };

function cpfDaSessao(s: Session): string {
  return (s.user.email ?? '').split('@')[0];
}

export default function Pagina() {
  const [estado, setEstado] = useState<Estado>({ tela: 'carregando' });

  const carregar = useCallback(async (sessao: Session | null) => {
    if (!sessao) return setEstado({ tela: 'login' });
    const { data, error } = await supabase.rpc('taxa_zero_minha_campanha');
    if (error) {
      if (error.message.includes('nao_cadastrado')) {
        await supabase.auth.signOut();
        return setEstado({ tela: 'login', aviso: 'Seu CPF não está cadastrado na campanha. Fale com o suporte da Showfair.' });
      }
      return setEstado({ tela: 'erro', mensagem: 'Não conseguimos carregar seus dados agora. Tente de novo em alguns minutos.' });
    }
    const c = data as Campanha;
    if (c.trocar_senha) setEstado({ tela: 'trocar_senha', cpf: cpfDaSessao(sessao) });
    else if (!c.aceite_em) setEstado({ tela: 'termo', dados: c });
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
  const aceitarTermo = async () => {
    const { data, error } = await supabase.rpc('taxa_zero_aceitar_termo');
    if (error || !data) return 'Não conseguimos registrar o seu aceite. Tente de novo.';
    await recarregar();
    return null;
  };

  return (
    <div className="app site">
      {/* A tela de entrada já vem pronta no HTML do servidor: pessoa e robô (Meta) veem o mesmo conteúdo.
          Enquanto confere se já há sessão, ela fica na tela; quem já entrou vai direto para o painel. */}
      {(estado.tela === 'carregando' || estado.tela === 'login') && <Login aviso={estado.tela === 'login' ? estado.aviso : undefined} />}
      {estado.tela === 'trocar_senha' && <TrocarSenha cpf={estado.cpf} aoConcluir={recarregar} aoSair={sair} />}
      {estado.tela === 'termo' && <Termo modo="aceitar" regras={estado.dados.regras} aoAceitar={aceitarTermo} aoSair={sair} />}
      {estado.tela === 'painel' && <Painel dados={estado.dados} buscarCorridas={buscarCorridas} aoSair={sair} avisos />}
      {estado.tela === 'erro' && (
        <div className="corpo centro">
          <p className="erro">{estado.mensagem}</p>
          <button className="btn-primario" onClick={recarregar}>
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  );
}
