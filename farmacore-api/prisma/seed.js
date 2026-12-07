"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// prisma/seed.ts – add seed for Medicamento, Lote and MovimientoInventario
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    // create meds
    const med1 = await prisma.medicamento.upsert({ where: { nombre: 'Paracetamol' }, update: {}, create: { nombre: 'Paracetamol', precioVenta: 5 } });
    const med2 = await prisma.medicamento.upsert({ where: { nombre: 'Amoxicilina' }, update: {}, create: { nombre: 'Amoxicilina', precioVenta: 10 } });
    // create lotes
    const lote1 = await prisma.lote.create({ data: { medicamentoId: med1.id, cantidadDisponible: 20, precioCompra: 3, fechaVencimiento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } });
    const lote2 = await prisma.lote.create({ data: { medicamentoId: med2.id, cantidadDisponible: 10, precioCompra: 7, fechaVencimiento: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) } });
}
main().catch(e => console.error(e)).finally(() => prisma.$disconnect());
