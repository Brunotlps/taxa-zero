'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';
import type { Corrida, Dados } from '@/lib/campanha';
import { Painel } from '@/components/Painel';

type Motorista = { provider_id: number; nome: string; tem_login: boolean; trocou_senha: boolean; teste: boolean };

type Estado =
  | { tela: 'carregando' }
  | { tela: 'login'; aviso?: string }
  | { tela: 'trocar'; email: string }
  | { tela: 'admin'; email: string; motoristas: Motorista[] };

export default function Admin() {
  const sb = useMemo(() => supabaseAdmin(), []);
  const [estado, setEstado] = useState<Estado>({ tela: 'carregando' });

  const carregar = useCallback(
    async (sessao: Session | null, tentouEntrar = false) => {
      if (!sessao) return setEstado({ tela: 'login' });
      const { data: ehAdmin } = await sb.rpc('taxa_zero_sou_admin');
      if (!ehAdmin) {
        await sb.auth.signOut();
        // Só avisa quando a pessoa acabou de tentar entrar; uma sessão antiga sem acesso some em silêncio
        return setEstado({ tela: 'login', aviso: tentouEntrar ? 'Este login não tem acesso de admin da Taxa Zero.' : undefined });
      }
      const { data: pendente } = await sb.rpc('taxa_zero_admin_trocar_senha_pendente');
      if (pendente) return setEstado({ tela: 'trocar', email: sessao.user.email ?? '' });
      const { data, error } = await sb.rpc('taxa_zero_admin_motoristas');
      if (error) return setEstado({ tela: 'login', aviso: 'Não conseguimos carregar a lista de motoristas.' });
      setEstado({ tela: 'admin', email: sessao.user.email ?? '', motoristas: data as Motorista[] });
    },
    [sb],
  );

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => carregar(data.session));
    const { data } = sb.auth.onAuthStateChange((evento, sessao) => {
      if (evento === 'SIGNED_OUT') setEstado((e) => (e.tela === 'login' ? e : { tela: 'login' }));
      if (evento === 'SIGNED_IN') carregar(sessao, true);
    });
    return () => data.subscription.unsubscribe();
  }, [sb, carregar]);

  return (
    <main className="admin">
      <header className="admin-topo">
        <div className="admin-marca">
          showfair <span>· Taxa Zero · Admin</span>
        </div>
        {(estado.tela === 'admin' || estado.tela === 'trocar') && (
          <button className="link" onClick={() => sb.auth.signOut()}>
            Sair
          </button>
        )}
      </header>
      {estado.tela === 'carregando' && <p className="secundario centro">Carregando…</p>}
      {estado.tela === 'login' && <LoginAdmin aviso={estado.aviso} />}
      {estado.tela === 'trocar' && (
        <TrocarSenhaAdmin
          email={estado.email}
          aoConcluir={() => sb.auth.getSession().then(({ data }) => carregar(data.session))}
        />
      )}
      {estado.tela === 'admin' && <Simulador email={estado.email} motoristas={estado.motoristas} />}
    </main>
  );
}

function LoginAdmin({ aviso }: { aviso?: string }) {
  const sb = useMemo(() => supabaseAdmin(), []);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
    setEnviando(false);
    if (error) setErro('E-mail ou senha incorretos.');
  }

  return (
    <section className="card">
      <h2>Entrar como admin</h2>
      <form onSubmit={entrar}>
        <label>
          E-mail
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Senha
          <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {(erro || aviso) && <p className="erro">{erro || aviso}</p>}
        <button className="botao" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="legenda">O login é o mesmo do Dash-Showfair: se você já usa o painel, entre com o mesmo e-mail e a mesma senha.</p>
    </section>
  );
}

function TrocarSenhaAdmin({ email, aoConcluir }: { email: string; aoConcluir: () => void }) {
  const sb = useMemo(() => supabaseAdmin(), []);
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    if (senha !== confirmacao) return setErro('As duas senhas não são iguais.');
    setErro(null);
    setEnviando(true);
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) {
      setEnviando(false);
      return setErro(
        error.message.toLowerCase().includes('different')
          ? 'A nova senha precisa ser diferente da atual.'
          : 'Não conseguimos salvar a senha. Tente de novo.',
      );
    }
    const { error: erroMarca } = await sb.rpc('taxa_zero_admin_senha_trocada');
    setEnviando(false);
    if (erroMarca) return setErro('Sua senha foi trocada, mas houve um erro ao liberar o acesso. Saia e entre de novo.');
    aoConcluir();
  }

  return (
    <section className="card">
      <h2>Crie a sua senha</h2>
      <p className="secundario">
        Você entrou como {email} com a senha que recebeu. Antes de continuar, troque por uma senha só sua.
      </p>
      <p className="aviso-admin">
        Atenção: esta senha também vale para o Dash-Showfair. O login é o mesmo nos dois, então a partir de agora você entra no
        painel com a senha nova.
      </p>
      <form onSubmit={salvar} noValidate>
        <label>
          Nova senha
          <input type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        <label>
          Repita a nova senha
          <input type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
        </label>
        <p className="legenda">Pelo menos 8 caracteres.</p>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button className="botao" disabled={enviando}>
          {enviando ? 'Salvando…' : 'Salvar senha e continuar'}
        </button>
      </form>
    </section>
  );
}

function Simulador({ email, motoristas: inicial }: { email: string; motoristas: Motorista[] }) {
  const sb = useMemo(() => supabaseAdmin(), []);
  const [motoristas, setMotoristas] = useState(inicial);
  const [providerId, setProviderId] = useState<string>('');
  const [data, setData] = useState('');
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const escolhido = motoristas.find((m) => String(m.provider_id) === providerId);

  useEffect(() => {
    if (!providerId) {
      setDados(null);
      return;
    }
    let cancelado = false;
    setCarregando(true);
    setErro(null);
    sb.rpc('taxa_zero_admin_ver', { p_provider_id: Number(providerId), p_hoje: data || null }).then(({ data: r, error }) => {
      if (cancelado) return;
      setCarregando(false);
      if (error) {
        setErro('Não conseguimos carregar a tela desse motorista.');
        setDados(null);
      } else setDados(r as Dados);
    });
    return () => {
      cancelado = true;
    };
  }, [sb, providerId, data]);

  const buscarCorridas = useCallback(
    async (semana: string) => {
      const { data: r, error } = await sb.rpc('taxa_zero_admin_corridas', { p_provider_id: Number(providerId), p_semana: semana });
      if (error) throw error;
      return r as Corrida[];
    },
    [sb, providerId],
  );

  return (
    <>
      <section className="card">
        <h2>Simular a tela do motorista</h2>
        <p className="secundario">Escolha um motorista para ver a tela exatamente como ele vê, com os dados reais. Entrou como {email}.</p>
        <label>
          Motorista
          <select value={providerId} onChange={(e) => setProviderId(e.target.value)}>
            <option value="">Selecione…</option>
            {motoristas.map((m) => (
              <option key={m.provider_id} value={m.provider_id}>
                {m.teste ? '[TESTE] ' : ''}
                {m.nome} · {m.provider_id}
                {!m.trocou_senha ? ' · ainda não entrou' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ver como se hoje fosse (opcional)
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        <p className="legenda">
          Sem data, usa o dia de hoje em Ji-Paraná{escolhido?.teste ? ' (o motorista de teste usa 30/12/2026)' : ''}. A data só muda qual é a
          semana atual; as corridas são sempre as reais.
        </p>
      </section>

      {escolhido?.tem_login && (
        <ResetarSenha
          key={escolhido.provider_id}
          motorista={escolhido}
          aoResetar={() =>
            setMotoristas((l) => l.map((m) => (m.provider_id === escolhido.provider_id ? { ...m, trocou_senha: false } : m)))
          }
        />
      )}
      {escolhido && !escolhido.trocou_senha && (
        <p className="aviso-admin">Este motorista ainda não trocou a senha inicial: ao entrar, ele verá antes a tela &quot;Crie sua senha&quot;.</p>
      )}
      {escolhido?.trocou_senha && dados && !dados.aceite_em && (
        <p className="aviso-admin">Este motorista ainda não aceitou o termo: ao entrar, ele verá antes o termo da campanha.</p>
      )}
      {erro && <p className="erro">{erro}</p>}
      {carregando && <p className="secundario centro">Carregando…</p>}

      {dados && !carregando && (
        <div className="simulacao">
          <div className="simulacao-rotulo">
            Visão de {escolhido?.nome ?? 'motorista'} {dados.hoje ? `em ${dados.hoje.split('-').reverse().join('/')}` : ''}
          </div>
          <div className="celular">
            <div className="app">
              <Painel key={providerId + (data || '')} dados={dados} buscarCorridas={buscarCorridas} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ResetarSenha({ motorista, aoResetar }: { motorista: Motorista; aoResetar: () => void }) {
  const sb = useMemo(() => supabaseAdmin(), []);
  const [estado, setEstado] = useState<'parado' | 'enviando' | 'feito' | 'erro'>('parado');

  async function resetar() {
    const ok = window.confirm(
      `Voltar a senha de ${motorista.nome} para o CPF? Ele sai de todos os aparelhos e cria uma senha nova no próximo acesso.`,
    );
    if (!ok) return;
    setEstado('enviando');
    const { error } = await sb.rpc('taxa_zero_admin_resetar_senha', { p_provider_id: motorista.provider_id });
    if (error) return setEstado('erro');
    setEstado('feito');
    aoResetar();
  }

  return (
    <section className="card">
      <h2>Esqueceu a senha?</h2>
      <p className="secundario">
        Volta a senha para o CPF do motorista (só os números). No próximo acesso ele entra com o CPF e cria uma senha nova.
      </p>
      {estado === 'feito' && <p className="aviso-admin">Pronto: a senha de {motorista.nome} agora é o CPF.</p>}
      {estado === 'erro' && <p className="erro">Não conseguimos voltar a senha. Tente de novo.</p>}
      <button type="button" className="botao" onClick={resetar} disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Voltando…' : 'Voltar a senha para o CPF'}
      </button>
    </section>
  );
}
