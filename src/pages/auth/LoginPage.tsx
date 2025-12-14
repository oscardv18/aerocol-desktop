import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plane, Database } from "lucide-react";
import { seedDatabase } from "@/lib/seeder";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [seeding, setSeeding] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    // In a real app, we would hash the password here before sending, 
    // or send plain text over HTTPS and hash on server.
    // For this simulation, we assume the input is the "hash" or we just pass it through.
    // The seed data has "hashed_password" as the password.
    const success = await login(email, password);
    
    if (success) {
      navigate("/");
    } else {
      setError("Credenciales inválidas");
    }
  };

  const handleSeed = async () => {
    if (!confirm("Esto BORRARÁ TODOS LOS DATOS y reiniciará la base de datos. ¿Estás seguro?")) return;
    
    setSeeding(true);
    try {
      await seedDatabase();
      alert("¡Base de datos reiniciada exitosamente! Ahora puedes iniciar sesión con admin@aerocol.com / admin123");
    } catch (err) {
      alert("Error al reiniciar. Revisa la consola.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <a href="#" className="flex items-center gap-2 self-center font-medium">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Plane className="size-4" />
          </div>
          Aerocol
        </a>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Bienvenido de nuevo</CardTitle>
            <CardDescription>
              Inicia sesión con tu correo y contraseña
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit}>
              <div className="grid gap-6">
                <div className="grid gap-6">
                  <div className="grid gap-2">
                    <Label htmlFor="email">Correo Electrónico</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="m@example.com"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <div className="flex items-center">
                      <Label htmlFor="password">Contraseña</Label>
                    </div>
                    <Input
                      id="password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  {error && (
                    <div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
                      {error}
                    </div>
                  )}
                  <Button type="submit" className="w-full">
                    Iniciar Sesión
                  </Button>
                </div>
              </div>
            </form>
            
            <div className="mt-8 pt-4 border-t flex justify-center">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleSeed} 
                disabled={seeding}
                className="text-xs text-muted-foreground"
              >
                <Database className="mr-2 h-3 w-3" />
                {seeding ? "Reiniciando..." : "Reiniciar Base de Datos"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
