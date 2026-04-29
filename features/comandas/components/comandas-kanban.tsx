"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useDroppable } from "@dnd-kit/core";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";

import type { ComandasBoard, ComandaCard as ComandaCardType, ComandaKanbanStatus } from "../types";
import { ComandaCard } from "./comanda-card";
import { ComandaDetailDialog } from "./comanda-detail-dialog";
import { FecharComandaDialog } from "./fechar-comanda-dialog";
import { useUpdateComandaStatus } from "../hooks/use-update-comanda-status";

const COLUMN_STATUS: Record<string, ComandaKanbanStatus> = {
  abertas: "em_aberto",
  emAtendimento: "em_atendimento",
  fechadas: "finalizada",
};

function DroppableColumn({
  id,
  title,
  count,
  colorClass,
  children,
  emptyMessage,
}: {
  id: string;
  title: string;
  count: number;
  colorClass: string;
  children: React.ReactNode;
  emptyMessage: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div className="flex flex-col gap-3 w-full md:min-w-[280px] md:flex-1">
      <div className="flex items-center gap-2 px-1">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <span className={`inline-flex size-5 items-center justify-center rounded-full text-xs font-bold ${colorClass}`}>
          {count}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={`flex flex-col gap-3 min-h-[120px] rounded-xl p-3 transition-colors ${
          isOver ? "bg-primary/5 ring-1 ring-primary/20" : "bg-muted/40"
        }`}
      >
        {count === 0 && !isOver ? (
          <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-border">
            <p className="text-xs text-muted-foreground">{emptyMessage}</p>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function DraggableCard({
  comanda,
  onClick,
  isFinalizada,
  onRequestPayment,
}: {
  comanda: ComandaCardType;
  onClick: () => void;
  isFinalizada: boolean;
  onRequestPayment?: (id: string, total: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: comanda.id,
    disabled: isFinalizada,
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform), opacity: isDragging ? 0.4 : 1 }
    : undefined;

  return (
    <div ref={setNodeRef} style={style}>
      <ComandaCard
        comanda={comanda}
        onClick={onClick}
        onRequestPayment={onRequestPayment}
        dragHandleProps={isFinalizada ? {} : { ...listeners, ...attributes }}
      />
    </div>
  );
}

interface ComandasKanbanProps {
  board: ComandasBoard["board"];
  onCardClick?: (id: string) => void;
  isLoading?: boolean;
}

export function ComandasKanban({ board, isLoading }: ComandasKanbanProps) {
  const [selectedComandaId, setSelectedComandaId] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<ComandaCardType | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<{ id: string; total: number } | null>(null);
  const updateStatus = useUpdateComandaStatus();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor)
  );

  const allCards = [...board.abertas, ...board.emAtendimento, ...board.fechadas];

  function handleDragStart(event: DragStartEvent) {
    const card = allCards.find((c) => c.id === event.active.id);
    setActiveCard(card ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveCard(null);
    const { active, over } = event;
    if (!over) return;

    const newColumnStatus = COLUMN_STATUS[over.id as string];
    if (!newColumnStatus) return;

    const card = allCards.find((c) => c.id === active.id);
    if (!card || card.status === newColumnStatus) return;

    updateStatus.mutate({ comandaId: card.id, status: newColumnStatus });
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 md:flex-row md:overflow-x-auto md:pb-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="w-full md:min-w-[280px] md:flex-1 space-y-3">
            <div className="h-6 w-24 animate-pulse rounded bg-muted" />
            <div className="h-40 animate-pulse rounded-xl bg-muted" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex flex-col gap-4 md:flex-row md:overflow-x-auto md:pb-2 lg:overflow-x-visible">
          <DroppableColumn
            id="abertas"
            title="Abertas"
            count={board.abertas.length}
            colorClass="bg-blue-100 text-blue-700"
            emptyMessage="Nenhuma comanda aberta"
          >
            {board.abertas.map((c) => (
              <DraggableCard
                key={c.id}
                comanda={c}
                onClick={() => setSelectedComandaId(c.id)}
                onRequestPayment={(id, total) => setPaymentTarget({ id, total })}
                isFinalizada={false}
              />
            ))}
          </DroppableColumn>

          <DroppableColumn
            id="emAtendimento"
            title="Em Atendimento"
            count={board.emAtendimento.length}
            colorClass="bg-amber-100 text-amber-700"
            emptyMessage="Nenhuma comanda em atendimento"
          >
            {board.emAtendimento.map((c) => (
              <DraggableCard
                key={c.id}
                comanda={c}
                onClick={() => setSelectedComandaId(c.id)}
                onRequestPayment={(id, total) => setPaymentTarget({ id, total })}
                isFinalizada={false}
              />
            ))}
          </DroppableColumn>

          <DroppableColumn
            id="fechadas"
            title="Fechadas"
            count={board.fechadas.length}
            colorClass="bg-emerald-100 text-emerald-700"
            emptyMessage="Nenhuma comanda fechada"
          >
            {board.fechadas.map((c) => (
              <DraggableCard
                key={c.id}
                comanda={c}
                onClick={() => setSelectedComandaId(c.id)}
                isFinalizada={true}
              />
            ))}
          </DroppableColumn>
        </div>

        <DragOverlay>
          {activeCard && (
            <ComandaCard comanda={activeCard} />
          )}
        </DragOverlay>
      </DndContext>

      {selectedComandaId && (
        <ComandaDetailDialog
          comandaId={selectedComandaId}
          onClose={() => setSelectedComandaId(null)}
        />
      )}

      {paymentTarget && (
        <FecharComandaDialog
          comandaId={paymentTarget.id}
          totalAmount={paymentTarget.total}
          isOpen={true}
          onClose={() => setPaymentTarget(null)}
        />
      )}
    </>
  );
}
