import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const medicines = [
  { nombre: "Paracetamol 500mg", precioVenta: 0.5, categoria: "Medicamento" },
  { nombre: "Amoxicilina 500mg", precioVenta: 1.2, categoria: "Medicamento" },
  { nombre: "Ibuprofeno 400mg", precioVenta: 0.8, categoria: "Medicamento" },
  { nombre: "Omeprazol 20mg", precioVenta: 0.7, categoria: "Medicamento" },
  { nombre: "Loratadina 10mg", precioVenta: 0.6, categoria: "Medicamento" },
  { nombre: "Azitromicina 500mg", precioVenta: 2.5, categoria: "Medicamento" },
  { nombre: "Metformina 850mg", precioVenta: 0.9, categoria: "Medicamento" },
  { nombre: "Losartán 50mg", precioVenta: 1.1, categoria: "Medicamento" },
  { nombre: "Jabón antibacterial 90g", precioVenta: 2.5, categoria: "Aseo personal", stockMinimo: 10 },
  { nombre: "Protector solar SPF50 90ml", precioVenta: 28, categoria: "Aseo personal", vencePronto: true },
  { nombre: "Pasta dental con flúor 90g", precioVenta: 7.5, categoria: "Aseo personal" },
  { nombre: "Cepillo dental adulto", precioVenta: 5, categoria: "Aseo personal" },
  { nombre: "Hilo dental 50m", precioVenta: 6.5, categoria: "Aseo personal" },
  { nombre: "Enjuague bucal 250ml", precioVenta: 12, categoria: "Aseo personal" },
  { nombre: "Champú familiar 400ml", precioVenta: 16, categoria: "Aseo personal" },
  { nombre: "Acondicionador 400ml", precioVenta: 17, categoria: "Aseo personal" },
  { nombre: "Jabón de glicerina 100g", precioVenta: 4.5, categoria: "Aseo personal" },
  { nombre: "Desodorante roll-on 50ml", precioVenta: 11, categoria: "Aseo personal" },
  { nombre: "Toallas higiénicas nocturnas 10u", precioVenta: 9, categoria: "Aseo personal" },
  { nombre: "Toallas higiénicas diarias 15u", precioVenta: 7, categoria: "Aseo personal" },
  { nombre: "Pañales para bebé talla M 10u", precioVenta: 19, categoria: "Aseo personal" },
  { nombre: "Pañales para adulto talla M 10u", precioVenta: 32, categoria: "Aseo personal" },
  { nombre: "Papel higiénico 4 rollos", precioVenta: 10, categoria: "Aseo personal" },
  { nombre: "Algodón 100g", precioVenta: 5, categoria: "Aseo personal" },
  { nombre: "Hisopos de algodón 100u", precioVenta: 4, categoria: "Aseo personal" },
  { nombre: "Alcohol en gel 250ml", precioVenta: 8, categoria: "Aseo personal" },
  { nombre: "Curitas adhesivas 20u", precioVenta: 6, categoria: "Aseo personal" },
  { nombre: "Crema corporal 200ml", precioVenta: 14, categoria: "Aseo personal" },
  { nombre: "Máquina de afeitar desechable 2u", precioVenta: 8.5, categoria: "Aseo personal" },
  { nombre: "Pasta dental infantil 60g", precioVenta: 6.5, categoria: "Aseo personal" }
] as const;

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

async function main() {
  const roles = await Promise.all(
    ["Administrador", "Colaborador", "Almacenero"].map((name) =>
      prisma.rol.upsert({ where: { name }, update: {}, create: { name } })
    )
  );
  const roleIds = new Map(roles.map((role) => [role.name, role.id]));
  const passwordHash = await bcrypt.hash("123456", 10);

  for (const user of [
    { username: "admin", nombre: "Segundo Cieza", role: "Administrador" },
    { username: "vendedor1", nombre: "David Mendoza", role: "Colaborador" },
    { username: "caja2", nombre: "Ana Torres", role: "Colaborador" },
    { username: "almacen1", nombre: "Carlos Ruiz", role: "Almacenero" }
  ]) {
    await prisma.usuario.upsert({
      where: { username: user.username },
      update: { nombre: user.nombre, passwordHash, debeCambiarClave: false, rolId: roleIds.get(user.role)! },
      create: {
        username: user.username,
        nombre: user.nombre,
        passwordHash,
        debeCambiarClave: false,
        rolId: roleIds.get(user.role)!
      }
    });
  }

  const providers = [
    { nombre: "Distribuidora Farmacéutica del Norte SAC", ruc: "20123456786" },
    { nombre: "Laboratorios Perú Farma", ruc: "20601234565" },
    { nombre: "Distribuidora Bienestar Personal SAC", ruc: "20555666771" }
  ];
  for (const proveedor of providers) {
    await prisma.proveedor.upsert({
      where: { ruc: proveedor.ruc },
      update: { nombre: proveedor.nombre },
      create: proveedor
    });
  }

  const medicationRecords = [];
  for (const [index, product] of medicines.entries()) {
    const medicamento = await prisma.medicamento.upsert({
      where: { nombre: product.nombre },
      update: {
        precioVenta: product.precioVenta,
        categoria: product.categoria,
        stockMinimo: "stockMinimo" in product ? product.stockMinimo : 5
      },
      create: {
        nombre: product.nombre,
        precioVenta: product.precioVenta,
        categoria: product.categoria,
        stockMinimo: "stockMinimo" in product ? product.stockMinimo : 5
      }
    });
    medicationRecords.push(medicamento);

    const codigo = `SEED-${String(index + 1).padStart(3, "0")}`;
    const initialQuantity = index === 0 ? 3 : index === 8 ? 6 : index === 9 ? 80 : 30;
    const lot = await prisma.lote.upsert({
      where: { codigo },
      update: {},
      create: {
        codigo,
        medicamentoId: medicamento.id,
        cantidadDisponible: initialQuantity,
        precioCompra: product.precioVenta * 0.6,
        fechaVencimiento: daysFromNow("vencePronto" in product ? 10 : 365)
      }
    });
    const reference = `SEED-INICIAL:${codigo}`;
    if (!(await prisma.movimientoInventario.findFirst({ where: { referencia: reference } }))) {
      await prisma.movimientoInventario.create({
        data: {
          loteId: lot.id,
          tipo: "ENTRADA",
          referencia: reference,
          cantidad: initialQuantity,
          fecha: daysFromNow(-365),
          usuarioId: (await prisma.usuario.findUniqueOrThrow({ where: { username: "admin" } })).id
        }
      });
    }

    if (![0, 8, 9].includes(index)) {
      const reserveCode = `SEED-RES-${String(index + 1).padStart(3, "0")}`;
      const reserveLot = await prisma.lote.upsert({
        where: { codigo: reserveCode },
        update: {},
        create: {
          codigo: reserveCode,
          medicamentoId: medicamento.id,
          cantidadDisponible: 120,
          precioCompra: product.precioVenta * 0.6,
          fechaVencimiento: daysFromNow(365)
        }
      });
      const reserveReference = `SEED-INICIAL:${reserveCode}`;
      if (!(await prisma.movimientoInventario.findFirst({ where: { referencia: reserveReference } }))) {
        await prisma.movimientoInventario.create({
          data: {
            loteId: reserveLot.id,
            tipo: "ENTRADA",
            referencia: reserveReference,
            cantidad: 120,
            fecha: daysFromNow(-365),
            usuarioId: (await prisma.usuario.findUniqueOrThrow({ where: { username: "admin" } })).id
          }
        });
      }
    }
  }

  const clients = [
    { nombre: "Cliente Frecuente 1", documento: "11111111", telefono: "900111111" },
    { nombre: "Cliente Frecuente 2", documento: "22222222", telefono: "900222222" },
    { nombre: "María Torres", documento: "33333333", telefono: "900333333" },
    { nombre: "José Ramírez", documento: "44444444", telefono: "900444444" },
    { nombre: "Lucía Flores", documento: "55555555", telefono: "900555555" },
    { nombre: "Pedro Salazar", documento: "66666666", telefono: "900666666" },
    { nombre: "Rosa Mendoza", documento: "77777777", telefono: "900777777" },
    { nombre: "Carlos Vega", documento: "88888888", telefono: "900888888" }
  ];
  const clientRecords = [];
  for (const cliente of clients) {
    clientRecords.push(await prisma.cliente.upsert({
      where: { documento: cliente.documento },
      update: { nombre: cliente.nombre, telefono: cliente.telefono },
      create: cliente
    }));
  }

  const user = await prisma.usuario.findUniqueOrThrow({ where: { username: "vendedor1" } });
  const saleable = medicationRecords.filter((_, index) => index !== 0 && index !== 8);
  for (let dayOffset = 29; dayOffset >= 0; dayOffset -= 1) {
    const date = daysFromNow(-dayOffset);
    date.setUTCHours(8, 0, 0, 0);
    let caja = await prisma.caja.findFirst({ where: { userId: user.id, openedAt: date } });
    if (!caja) {
      caja = await prisma.caja.create({
        data: {
          userId: user.id,
          apertura: 150,
          estado: "CLOSED",
          openedAt: date,
          closedAt: new Date(date.getTime() + 10 * 60 * 60 * 1000)
        }
      });
    }

    for (let saleIndex = 0; saleIndex < 4; saleIndex += 1) {
      const receiptNumber = `DEMO-BOL-${date.toISOString().slice(0, 10).replaceAll("-", "")}-${saleIndex + 1}`;
      if (await prisma.comprobante.findUnique({ where: { numero: receiptNumber } })) continue;

      const saleDate = new Date(date.getTime() + (saleIndex + 1) * 60 * 60 * 1000);
      const itemCount = 2 + ((dayOffset + saleIndex) % 2);
      const items = Array.from({ length: itemCount }, (_, itemIndex) => ({
        medicamento: saleable[(dayOffset * 7 + saleIndex * 5 + itemIndex * 11) % saleable.length],
        cantidad: 1 + ((dayOffset + saleIndex + itemIndex) % 3)
      }));

      await prisma.$transaction(async (tx) => {
        let total = 0;
        let cost = 0;
        const details = [];

        for (const item of items) {
          let remaining = item.cantidad;
          const lots = await tx.lote.findMany({
            where: {
              medicamentoId: item.medicamento.id,
              cantidadDisponible: { gt: 0 },
              fechaVencimiento: { gt: saleDate }
            },
            orderBy: { fechaVencimiento: "asc" }
          });
          if (lots.reduce((sum, lot) => sum + lot.cantidadDisponible, 0) < remaining) {
            throw new Error(`Stock insuficiente para datos demo: ${item.medicamento.nombre}`);
          }

          for (const lot of lots) {
            if (remaining === 0) break;
            const quantity = Math.min(remaining, lot.cantidadDisponible);
            await tx.lote.update({
              where: { id: lot.id },
              data: { cantidadDisponible: { decrement: quantity } }
            });
            await tx.movimientoInventario.create({
              data: {
                loteId: lot.id,
                tipo: "SALIDA",
                referencia: `Venta ${receiptNumber}`,
                cantidad: quantity,
                fecha: saleDate,
                usuarioId: user.id
              }
            });
            details.push({
              medicamentoId: item.medicamento.id,
              loteId: lot.id,
              cantidad: quantity,
              precioUnitario: item.medicamento.precioVenta,
              subtotal: item.medicamento.precioVenta * quantity
            });
            total += item.medicamento.precioVenta * quantity;
            cost += lot.precioCompra * quantity;
            remaining -= quantity;
          }
        }

        await tx.venta.create({
          data: {
            usuarioId: user.id,
            cajaId: caja.id,
            clienteId: clientRecords[(dayOffset + saleIndex) % clientRecords.length].id,
            metodoPago: ["EFECTIVO", "TARJETA", "YAPE"][(dayOffset + saleIndex) % 3],
            total,
            gananciaReal: total - cost,
            createdAt: saleDate,
            detalles: { create: details },
            comprobante: { create: { numero: receiptNumber, tipo: "BOLETA", createdAt: saleDate } }
          }
        });
      }, { isolationLevel: "Serializable" });
    }
  }

  const supplierByRuc = new Map(
    (await prisma.proveedor.findMany({ where: { ruc: { in: providers.map((provider) => provider.ruc) } } }))
      .map((provider) => [provider.ruc, provider.id])
  );
  for (const [index, order] of [
    {
      numero: "DEMO-OC-001",
      proveedorRuc: providers[0].ruc,
      items: [[1, 120], [3, 80], [4, 60]]
    },
    {
      numero: "DEMO-OC-002",
      proveedorRuc: providers[2].ruc,
      items: [[10, 40], [13, 30], [25, 50]]
    }
  ].entries()) {
    const existingOrder = await prisma.pedidoProveedor.findFirst({ where: { numero: order.numero } });
    if (!existingOrder) {
      await prisma.pedidoProveedor.create({
        data: {
          numero: order.numero,
          proveedorId: supplierByRuc.get(order.proveedorRuc)!,
          estado: "PENDIENTE",
          createdAt: daysFromNow(-(index + 2)),
          detalles: {
            create: order.items.map(([medicineIndex, quantity]) => ({
              medicamentoId: medicationRecords[medicineIndex].id,
              cantidad: quantity,
              precioCompra: medicines[medicineIndex].precioVenta * 0.55,
              fechaVencimiento: daysFromNow(730)
            }))
          }
        }
      });
    }
  }
}

main()
  .catch((error: unknown) => {
    console.error("No se pudo completar el seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
