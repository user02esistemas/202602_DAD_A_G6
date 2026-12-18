BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[Rol] (
    [id] INT NOT NULL IDENTITY(1,1),
    [name] NVARCHAR(1000) NOT NULL,
    CONSTRAINT [Rol_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Rol_name_key] UNIQUE NONCLUSTERED ([name])
);

-- CreateTable
CREATE TABLE [dbo].[Usuario] (
    [id] INT NOT NULL IDENTITY(1,1),
    [username] NVARCHAR(1000) NOT NULL,
    [nombre] NVARCHAR(1000) NOT NULL,
    [passwordHash] NVARCHAR(1000) NOT NULL,
    [debeCambiarClave] BIT NOT NULL CONSTRAINT [Usuario_debeCambiarClave_df] DEFAULT 0,
    [rolId] INT NOT NULL,
    CONSTRAINT [Usuario_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Usuario_username_key] UNIQUE NONCLUSTERED ([username])
);

-- CreateTable
CREATE TABLE [dbo].[Caja] (
    [id] INT NOT NULL IDENTITY(1,1),
    [userId] INT NOT NULL,
    [apertura] FLOAT(53) NOT NULL,
    [estado] NVARCHAR(1000) NOT NULL CONSTRAINT [Caja_estado_df] DEFAULT 'OPEN',
    [openedAt] DATETIME2 NOT NULL CONSTRAINT [Caja_openedAt_df] DEFAULT CURRENT_TIMESTAMP,
    [closedAt] DATETIME2,
    CONSTRAINT [Caja_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Cliente] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(1000) NOT NULL,
    [documento] NVARCHAR(1000),
    [telefono] NVARCHAR(1000),
    [email] NVARCHAR(1000),
    [fechaNacimiento] DATE,
    CONSTRAINT [Cliente_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Cliente_documento_key] UNIQUE NONCLUSTERED ([documento])
);

-- CreateTable
CREATE TABLE [dbo].[Venta] (
    [id] INT NOT NULL IDENTITY(1,1),
    [usuarioId] INT NOT NULL,
    [cajaId] INT NOT NULL,
    [clienteId] INT,
    [metodoPago] NVARCHAR(1000) NOT NULL,
    [total] FLOAT(53) NOT NULL CONSTRAINT [Venta_total_df] DEFAULT 0,
    [subtotalBruto] FLOAT(53),
    [descuentoTotal] FLOAT(53),
    [promocionesAplicadas] NVARCHAR(1000),
    [gananciaReal] FLOAT(53) NOT NULL CONSTRAINT [Venta_gananciaReal_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Venta_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Venta_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[SolicitudVenta] (
    [idempotencyKey] NVARCHAR(128) NOT NULL,
    [solicitudHash] NVARCHAR(1000) NOT NULL,
    [usuarioId] INT NOT NULL,
    [ventaId] INT NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [SolicitudVenta_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [SolicitudVenta_pkey] PRIMARY KEY CLUSTERED ([idempotencyKey]),
    CONSTRAINT [SolicitudVenta_ventaId_key] UNIQUE NONCLUSTERED ([ventaId])
);

-- CreateTable
CREATE TABLE [dbo].[DetalleVenta] (
    [id] INT NOT NULL IDENTITY(1,1),
    [ventaId] INT NOT NULL,
    [medicamentoId] INT NOT NULL,
    [loteId] INT,
    [cantidad] INT NOT NULL,
    [precioUnitario] FLOAT(53) NOT NULL,
    [descuento] FLOAT(53) NOT NULL CONSTRAINT [DetalleVenta_descuento_df] DEFAULT 0,
    [subtotal] FLOAT(53) NOT NULL,
    CONSTRAINT [DetalleVenta_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Comprobante] (
    [id] INT NOT NULL IDENTITY(1,1),
    [ventaId] INT NOT NULL,
    [numero] NVARCHAR(1000) NOT NULL,
    [tipo] NVARCHAR(1000) NOT NULL CONSTRAINT [Comprobante_tipo_df] DEFAULT 'BOLETA',
    [estadoEmision] NVARCHAR(1000) NOT NULL CONSTRAINT [Comprobante_estadoEmision_df] DEFAULT 'PENDIENTE',
    [codigoVerificacion] NVARCHAR(1000),
    [fechaEmision] DATETIME2,
    [mensajeEmision] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Comprobante_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Comprobante_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Comprobante_ventaId_key] UNIQUE NONCLUSTERED ([ventaId]),
    CONSTRAINT [Comprobante_numero_key] UNIQUE NONCLUSTERED ([numero])
);

-- CreateTable
CREATE TABLE [dbo].[Proveedor] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(1000) NOT NULL,
    [ruc] NVARCHAR(1000) NOT NULL,
    CONSTRAINT [Proveedor_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Proveedor_ruc_key] UNIQUE NONCLUSTERED ([ruc])
);

-- CreateTable
CREATE TABLE [dbo].[PedidoProveedor] (
    [id] INT NOT NULL IDENTITY(1,1),
    [numero] NVARCHAR(1000),
    [proveedorId] INT NOT NULL,
    [usuarioId] INT,
    [estado] NVARCHAR(1000) NOT NULL CONSTRAINT [PedidoProveedor_estado_df] DEFAULT 'PENDIENTE',
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [PedidoProveedor_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [PedidoProveedor_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[DetallePedido] (
    [id] INT NOT NULL IDENTITY(1,1),
    [pedidoId] INT NOT NULL,
    [medicamentoId] INT NOT NULL,
    [cantidad] INT NOT NULL,
    [precioCompra] FLOAT(53) NOT NULL,
    [fechaVencimiento] DATETIME2 NOT NULL,
    CONSTRAINT [DetallePedido_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Medicamento] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(1000) NOT NULL,
    [categoria] NVARCHAR(1000) NOT NULL CONSTRAINT [Medicamento_categoria_df] DEFAULT 'Medicamento',
    [precioVenta] FLOAT(53) NOT NULL,
    [stockMinimo] INT NOT NULL CONSTRAINT [Medicamento_stockMinimo_df] DEFAULT 5,
    CONSTRAINT [Medicamento_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Medicamento_nombre_key] UNIQUE NONCLUSTERED ([nombre])
);

-- CreateTable
CREATE TABLE [dbo].[Lote] (
    [id] INT NOT NULL IDENTITY(1,1),
    [codigo] NVARCHAR(1000) NOT NULL,
    [medicamentoId] INT NOT NULL,
    [cantidadDisponible] INT NOT NULL CONSTRAINT [Lote_cantidadDisponible_df] DEFAULT 0,
    [precioCompra] FLOAT(53) NOT NULL,
    [fechaVencimiento] DATETIME2 NOT NULL,
    CONSTRAINT [Lote_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Lote_codigo_key] UNIQUE NONCLUSTERED ([codigo])
);

-- CreateTable
CREATE TABLE [dbo].[MovimientoInventario] (
    [id] INT NOT NULL IDENTITY(1,1),
    [loteId] INT NOT NULL,
    [tipo] NVARCHAR(1000) NOT NULL,
    [referencia] NVARCHAR(1000),
    [cantidad] INT NOT NULL,
    [fecha] DATETIME2 NOT NULL CONSTRAINT [MovimientoInventario_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [usuarioId] INT NOT NULL,
    CONSTRAINT [MovimientoInventario_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- AddForeignKey
ALTER TABLE [dbo].[Usuario] ADD CONSTRAINT [Usuario_rolId_fkey] FOREIGN KEY ([rolId]) REFERENCES [dbo].[Rol]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Caja] ADD CONSTRAINT [Caja_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Venta] ADD CONSTRAINT [Venta_usuarioId_fkey] FOREIGN KEY ([usuarioId]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Venta] ADD CONSTRAINT [Venta_cajaId_fkey] FOREIGN KEY ([cajaId]) REFERENCES [dbo].[Caja]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Venta] ADD CONSTRAINT [Venta_clienteId_fkey] FOREIGN KEY ([clienteId]) REFERENCES [dbo].[Cliente]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[SolicitudVenta] ADD CONSTRAINT [SolicitudVenta_ventaId_fkey] FOREIGN KEY ([ventaId]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleVenta] ADD CONSTRAINT [DetalleVenta_ventaId_fkey] FOREIGN KEY ([ventaId]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleVenta] ADD CONSTRAINT [DetalleVenta_medicamentoId_fkey] FOREIGN KEY ([medicamentoId]) REFERENCES [dbo].[Medicamento]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleVenta] ADD CONSTRAINT [DetalleVenta_loteId_fkey] FOREIGN KEY ([loteId]) REFERENCES [dbo].[Lote]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Comprobante] ADD CONSTRAINT [Comprobante_ventaId_fkey] FOREIGN KEY ([ventaId]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[PedidoProveedor] ADD CONSTRAINT [PedidoProveedor_proveedorId_fkey] FOREIGN KEY ([proveedorId]) REFERENCES [dbo].[Proveedor]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[PedidoProveedor] ADD CONSTRAINT [PedidoProveedor_usuarioId_fkey] FOREIGN KEY ([usuarioId]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetallePedido] ADD CONSTRAINT [DetallePedido_pedidoId_fkey] FOREIGN KEY ([pedidoId]) REFERENCES [dbo].[PedidoProveedor]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetallePedido] ADD CONSTRAINT [DetallePedido_medicamentoId_fkey] FOREIGN KEY ([medicamentoId]) REFERENCES [dbo].[Medicamento]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Lote] ADD CONSTRAINT [Lote_medicamentoId_fkey] FOREIGN KEY ([medicamentoId]) REFERENCES [dbo].[Medicamento]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MovimientoInventario] ADD CONSTRAINT [MovimientoInventario_loteId_fkey] FOREIGN KEY ([loteId]) REFERENCES [dbo].[Lote]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MovimientoInventario] ADD CONSTRAINT [MovimientoInventario_usuarioId_fkey] FOREIGN KEY ([usuarioId]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

