'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { emailDoCpf, mascararCpf, soDigitos } from '@/lib/campanha';

export function Login({ aviso }: { aviso?: string }) {
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (soDigitos(cpf).length !== 11) {
      setErro('Digite os 11 números do seu CPF.');
      return;
    }
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: emailDoCpf(cpf), password: senha });
    setEnviando(false);
    if (error) setErro('CPF ou senha incorretos.');
  }

  return (
    <>
      <section className="capa">
        <span className="rotulo">Campanha Taxa Zero</span>
        <h1>Rode mais. Pague zero de taxa.</h1>
        <p>Entre para ver suas corridas da semana e quanto você já garantiu.</p>
      </section>

      <section className="card">
        <form onSubmit={entrar}>
          <label>
            CPF
            <input
              inputMode="numeric"
              autoComplete="username"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(e) => setCpf(mascararCpf(e.target.value))}
            />
          </label>
          <label>
            Senha
            <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          {(erro || aviso) && <p className="erro">{erro || aviso}</p>}
          <button className="botao" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
          <p className="legenda centro">
            No primeiro acesso, a senha é o seu CPF (só números). Esqueceu a senha? Fale com o suporte da Showfair.
          </p>
        </form>
      </section>
    </>
  );
}
