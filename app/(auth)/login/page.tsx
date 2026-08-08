import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col justify-center gap-4 border-x border-border bg-background p-6">
      <div className="mb-4 text-center">
        <h1 className="text-xl font-semibold">Inventario de Prendas</h1>
        <p className="text-sm text-muted-foreground">Ingresa para continuar</p>
      </div>
      <Input type="email" placeholder="Email" autoComplete="username" />
      <Input type="password" placeholder="Contraseña" autoComplete="current-password" />
      <Button className="w-full">Iniciar sesión</Button>
    </div>
  );
}
