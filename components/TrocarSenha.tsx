'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { validarNovaSenha } from '@/lib/campanha';

export function TrocarSenha({ cpf, aoConcluir }: { cpf: string; aoConcluir: () => void }) {
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const problema = validarNovaSenha(senha, confirmacao, cpf);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) {
      setEnviando(false);
      setErro(
        error.message.toLowerCase().includes('different')
          ? 'A nova senha precisa ser diferente da atual.'
          : 'Não conseguimos salvar a senha. Tente de novo.',
      );
      return;
    }
    const { error: erroMarca } = await supabase.rpc('taxa_zero_senha_trocada');
    setEnviando(false);
    if (erroMarca) {
      setErro('Sua senha foi trocada, mas houve um erro ao liberar o acesso. Tente entrar de novo.');
      return;
    }
    aoConcluir();
  }

  return (
    <section className="card">
      <h2>Crie sua senha</h2>
      <p className="secundario">
        É o seu primeiro acesso. Para proteger seus dados, crie uma senha só sua. Ela precisa ter pelo menos 6 caracteres e não pode ser o seu CPF.
      </p>
      <form onSubmit={salvar}>
        <label>
          Nova senha
          <input type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        <label>
          Repita a nova senha
          <input type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button className="botao" disabled={enviando}>
          {enviando ? 'Salvando…' : 'Salvar senha e continuar'}
        </button>
      </form>
    </section>
  );
}
