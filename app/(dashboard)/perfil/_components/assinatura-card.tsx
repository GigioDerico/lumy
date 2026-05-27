import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type AssinaturaCardProps = {
  salonCreatedAt: string;
};

export function AssinaturaCard({ salonCreatedAt }: AssinaturaCardProps) {
  const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(salonCreatedAt));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Assinatura</CardTitle>
        <CardDescription>Informações do seu plano Lumy</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
          <div>
            <p className="text-sm font-medium">Plano atual</p>
            <p className="text-xs text-muted-foreground">Ativo desde {dataFormatada}</p>
          </div>
          <Badge variant="secondary" className="bg-primary/10 text-primary">
            Starter
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <a href="mailto:suporte@lumy.com.br">Gerenciar assinatura</a>
          </Button>
          <Badge variant="outline" className="text-xs text-muted-foreground">
            Em breve
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
