export function Progresso({ valor, classe = "" }: { valor: number; classe?: string }) {
  const percentual = Math.round(Math.min(Math.max(valor, 0), 1) * 100);
  return (
    <div
      className={`progresso ${classe}`}
      role="progressbar"
      aria-valuenow={percentual}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${percentual}%` }} />
    </div>
  );
}
