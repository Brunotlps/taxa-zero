'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { validarNovaSenha } from '@/lib/campanha';
import { Barra } from '@/components/Barra';

export function TrocarSenha({ cpf, aoConcluir, aoSair }: { cpf: string; aoConcluir: () => void; aoSair: () => void }) {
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
    <section className="tela">
      <Barra aoSair={aoSair} />
      <main className="rolagem">
        <div className="corpo">
          <div className="cabeca">
            <span className="selo">primeiro acesso</span>
            <h1 className="titulo-pagina">Crie a sua senha.</h1>
            <p className="sub-pagina">Para proteger seus dados, troque a senha inicial (o seu CPF) por uma senha só sua.</p>
          </div>
          <form className="card formulario" onSubmit={salvar} noValidate>
            <label htmlFor="nova">Nova senha</label>
            <input id="nova" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <label htmlFor="repete">Repita a nova senha</label>
            <input id="repete" type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
            <p className="nota">Pelo menos 6 caracteres, e não pode ser o seu CPF.</p>
            {erro && (
              <p className="erro" role="alert">
                {erro}
              </p>
            )}
            <button className="btn-primario" disabled={enviando}>
              {enviando ? 'Salvando…' : 'Salvar senha e continuar'}
            </button>
          </form>
        </div>
      </main>
    </section>
  );
}
