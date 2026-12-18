'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { emailDoCpf, mascararCpf, soDigitos } from '@/lib/campanha';
import { Marca } from '@/components/Icones';

export function Login({ aviso }: { aviso?: string }) {
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [cpfInvalido, setCpfInvalido] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (soDigitos(cpf).length !== 11) {
      setCpfInvalido(true);
      setErro('Digite os 11 números do seu CPF.');
      return;
    }
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: emailDoCpf(cpf), password: senha });
    setEnviando(false);
    if (error) setErro('CPF ou senha incorretos.');
  }

  return (
    <section className="tela login">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="motivo" src="/motivo-login.svg" alt="" aria-hidden="true" />
      <div className="login-topo">
        <Marca />
        <span className="selo-campanha">Campanha Taxa Zero</span>
        <h1>Fez 10 corridas na semana, taxa zero.</h1>
        <p>Com 15 corridas, você ganha também R$ 2 por corrida. Entre para ver como está a sua semana.</p>
      </div>
      <form className="login-form" onSubmit={entrar} noValidate>
        <label htmlFor="cpf">Seu CPF</label>
        <input
          id="cpf"
          inputMode="numeric"
          autoComplete="username"
          placeholder="000.000.000-00"
          maxLength={14}
          value={cpf}
          aria-invalid={cpfInvalido || undefined}
          onChange={(e) => {
            setCpf(mascararCpf(e.target.value));
            setCpfInvalido(false);
          }}
        />
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {(erro || aviso) && (
          <p className="erro" role="alert">
            {erro || aviso}
          </p>
        )}
        <button className="btn-primario" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="login-nota">
          <b>Primeiro acesso?</b> A senha é o seu CPF, só os números. Esqueceu a senha? Fale com o suporte da Showfair.
        </p>
        <p className="login-nota">Para motoristas parceiros de Ji-Paraná com cadastro aprovado. Campanha de 21/12/2026 a 31/01/2027.</p>
      </form>
    </section>
  );
}
