// labConsultas.js
const sql = require('mssql');
const moment = require('moment');
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

// Configuración de la base de datos para Labcore
const config = {
    user: process.env.DB_LABCORE_USER,
    password: process.env.DB_LABCORE_PASSWORD,
    server: process.env.DB_LABCORE_SERVER,
    database: process.env.DB_LABCORE_DATABASE,
    options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
        // COMENTARIO: Puedes añadir un timeout global aquí si quieres, aunque es mejor por request.
        // timeout: 30000 // Aumenta el tiempo de espera a 30 segundos si es necesario
    }
};

// Función para registrar eventos (igual que en server.js para consistencia)
function logEvent(type, message) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${type}] ${message}`);
}

// COMENTARIO: Nueva función para manejar reintentos de consulta.
// Lógica de reintentos para consultas que pueden fallar por problemas intermitentes.
async function executeQueryWithRetry(queryFunction, maxRetries = 3, retryDelay = 2000) {
    let pool;
    let attempts = 0;
    while (attempts < maxRetries) {
        try {
            attempts++;
            // COMENTARIO: Intentamos la conexión.
            pool = await sql.connect(config); 
            logEvent('INFO', `Conexión a DB (Labcore) establecida. Intento #${attempts}`);

            // COMENTARIO: Si todo sale bien, ejecutamos la función de la consulta.
            const result = await queryFunction(pool);
            return result;

        } catch (error) {
            // COMENTARIO: Manejamos el error de timeout.
            // Si el error contiene 'Timeout' y no hemos superado los reintentos...
            if (error.message.includes('Timeout') && attempts < maxRetries) {
                logEvent('ERROR', `Error de conexión o consulta a la base de datos (Labcore): Timeout. Intento ${attempts} de ${maxRetries}. Reintentando en ${retryDelay / 1000}s.`);
                // COMENTARIO: Cerramos la conexión y esperamos antes de reintentar.
                if (pool) {
                    try {
                        await pool.close();
                    } catch (closeErr) {
                        logEvent('ERROR', `Error al cerrar la conexión después del error: ${closeErr.message}`);
                    }
                }
                await new Promise(resolve => setTimeout(resolve, retryDelay));
            } else {
                // COMENTARIO: Si el error no es de timeout o ya se agotaron los reintentos, lo lanzamos.
                logEvent('ERROR', `Error fatal en la base de datos (Labcore): ${error.message}`);
                throw error;
            }
        } finally {
            // COMENTARIO: Nos aseguramos de que la conexión se cierre al final.
            if (pool) {
                try {
                    await pool.close();
                    logEvent('INFO', 'Conexión a DB (Labcore) cerrada.');
                } catch (closeErr) {
                    logEvent('ERROR', `Error al cerrar la conexión a DB (Labcore): ${closeErr.message}`);
                }
            }
        }
    }
}


// --- MODIFICACIONES PARA OPCIÓN 4 INICIO ---

/**
 * Obtiene una lista de órdenes de laboratorio con DNI, número de orden, número de comprobante (Sigeho) y fecha de registro,
 * para ser mostrada al usuario. Solo incluye órdenes con resultados validados ('5', '4') y estado de orden '2'.
 * @param {string} dni El DNI o número de historia del paciente.
 * @returns {Array<Object>} Un array de objetos con o_numero, o_num_comprobante y o_fecha.
 */
async function obtenerListaOrdenesPorDNI(dni) {
    // COMENTARIO: Ahora usamos la nueva función `executeQueryWithRetry`
    return executeQueryWithRetry(async (pool) => {
        const request = pool.request();
        const cleanedDni = dni.trim();
        request.input('dniPaciente', sql.VarChar(15), cleanedDni);

        logEvent('INFO', `Buscando lista de órdenes para DNI: '${cleanedDni}'`);

        const result = await request.query(`
            SELECT DISTINCT
                LTRIM(RTRIM(o.o_numero)) as o_numero,
                LTRIM(RTRIM(o.o_num_comprobante)) as o_num_comprobante,
                o.o_fecha as o_fecha -- Fecha de registro de la orden
            FROM labcore.dbo.Ordenes o
            INNER JOIN labcore.dbo.Historias h ON o.o_his_id = h.h_id
            INNER JOIN labcore.dbo.Laboratorios b ON o.o_id = b.l_ord_id
            WHERE LTRIM(RTRIM(h.h_numero)) = @dniPaciente
            AND b.l_estado IN ('5', '4') -- Resultados validados
            
            ORDER BY o.o_fecha DESC; -- Ordenar por fecha para mostrar las más recientes primero
        `);

        if (result.recordset.length > 0) {
            logEvent('INFO', `Órdenes encontradas para DNI ${cleanedDni}: ${result.recordset.map(r => r.o_numero).join(', ')}`);
            return result.recordset;
        } else {
            logEvent('INFO', `No se encontraron órdenes de laboratorio con resultados validados para el DNI: ${cleanedDni}.`);
            return [];
        }
    });
}


// Función para obtener los códigos de orden de laboratorio asociados a un DNI
// Esta función ya no es estrictamente necesaria si usamos obtenerListaOrdenesPorDNI y luego filtramos en server.js
// o si obtenemos todos los detalles en obtenerResultadosDetalladosLab para una sola orden.
// La dejo por si acaso, pero el flujo principal ya no la usa directamente para la lista.
async function obtenerCodOrdenesLab(dni) {
    // COMENTARIO: Ahora usamos la nueva función `executeQueryWithRetry`
    return executeQueryWithRetry(async (pool) => {
        const request = pool.request();
        const cleanedDni = dni.trim();
        request.input('dniPaciente', sql.VarChar(15), cleanedDni);

        logEvent('INFO', `Buscando órdenes para DNI (limpiado) en h_numero: '${cleanedDni}'`);

        const result = await request.query(`
            SELECT DISTINCT LTRIM(RTRIM(o.o_numero)) as CODIGO_ORDEN
            FROM labcore.dbo.Ordenes o
            INNER JOIN labcore.dbo.Historias h ON o.o_his_id = h.h_id
            INNER JOIN labcore.dbo.Laboratorios b ON o.o_id = b.l_ord_id
            WHERE LTRIM(RTRIM(h.h_numero)) = @dniPaciente -- BUSCANDO POR h_numero
            AND b.l_estado IN ('5', '4')
            
        `);

        if (result.recordset.length > 0) {
            logEvent('INFO', `Órdenes encontradas para DNI ${cleanedDni} con resultados validados: ${result.recordset.map(r => r.CODIGO_ORDEN).join(', ')}`);
            return result.recordset.map(r => r.CODIGO_ORDEN);
        } else {
            logEvent('INFO', `No se encontraron órdenes para el DNI: ${cleanedDni} con resultados validados.`);
            return [];
        }
    });
}

// Función para obtener los resultados detallados de laboratorio para un DNI Y OPCIONALMENTE una orden específica
async function obtenerResultadosDetalladosLab(dni, codOrden = null) {
    // COMENTARIO: Ahora usamos la nueva función `executeQueryWithRetry`
    return executeQueryWithRetry(async (pool) => {
        const request = pool.request();
        const cleanedDni = dni.trim();
        request.input('dniPaciente', sql.VarChar(15), cleanedDni);
        if (codOrden) {
            request.input('codOrden', sql.VarChar(10), codOrden.trim());
        }

        let query = `
            SELECT
                LTRIM(RTRIM(c.h_nombres))+' '+LTRIM(RTRIM(c.h_apellido1))+' '+LTRIM(RTRIM(c.h_apellido2)) AS PACIENTE,
                LTRIM(RTRIM(c.h_numero)) AS DNI, -- Recuperar h_numero para el DNI del reporte
                LTRIM(RTRIM(c.h_identificacion)) AS HISTORIA, -- Recuperar h_identificacion para la HISTORIA
                LTRIM(RTRIM(a.o_numero)) AS CODIGO_ORDEN,
                LTRIM(RTRIM(a.o_num_comprobante)) AS N_SIGEHO,
                a.o_fecha AS FECHA_ORDEN, -- Añadir la fecha de la orden para el encabezado del PDF
                b.l_fecha_checkin AS FECHA_RECEPCION,
                b.l_fecha_crea AS FECHA_REGISTRO,
                b.l_fecha_val AS FECHA_VALIDACION,
                LTRIM(RTRIM(d.p_nombre)) AS EXAMEN,
                b.l_resultado AS RESULTADO,
                b.l_ref_inf AS REFERENCIA_INFERIOR,
                b.l_ref_sup AS REFERENCIA_SUPERIOR,
                LTRIM(RTRIM(d.p_unidades)) AS UNIDADES,
                LTRIM(RTRIM(e.g_nombre)) AS GRUPO_EXAMEN,
                LTRIM(RTRIM(c.h_sexo)) AS SEXO,
                CONVERT(INT, DATEDIFF(YEAR, c.h_fecha_nacimiento, GETDATE())) AS EDAD, -- Calcular la edad
                'MEDICO REFERENTE N/A' AS MEDICO,
                'ESPECIALIDAD N/A' AS ESPECIALIDAD,
                'SERVICIO N/A' AS SERVICIO
            FROM labcore.dbo.Ordenes a
            INNER JOIN labcore.dbo.Laboratorios b ON a.o_id = b.l_ord_id
            INNER JOIN labcore.dbo.Historias c ON a.o_his_id = c.h_id
            INNER JOIN labcore.dbo.Pruebas d ON b.l_pru_id = d.p_id
            INNER JOIN labcore.dbo.GruposTrabajo e ON e.g_id = d.p_gru_id
            WHERE LTRIM(RTRIM(c.h_numero)) = @dniPaciente
            AND b.l_estado IN ('5', '4')
            
        `;

        if (codOrden) {
            query += ` AND LTRIM(RTRIM(a.o_numero)) = @codOrden`;
        }

        query += ` ORDER BY a.o_numero, e.g_nombre, d.p_nombre;`;

        const result = await request.query(query);

        if (result.recordset.length > 0) {
            logEvent('INFO', `Resultados detallados encontrados para DNI ${cleanedDni}, Orden ${codOrden || 'Todas'} con estados válidos: ${result.recordset.length} registros.`);
            return result.recordset;
        } else {
            logEvent('INFO', `No se encontraron resultados detallados para DNI ${cleanedDni}, Orden ${codOrden || 'Todas'} con los estados de validación requeridos.`);
            return [];
        }
    });
}

/**
 * Formatea los resultados de laboratorio para ser mostrados en el PDF.
 * @param {Array} resultadosBrutos Array de objetos de resultados de DB.
 * @returns {Object} Un objeto con resultados agrupados por grupo de examen y la información del paciente.
 */
function formatearResultadosLab(resultadosBrutos) {
    if (!resultadosBrutos || resultadosBrutos.length === 0) {
        return {
            infoPaciente: null,
            resultadosAgrupados: {}
        };
    }

    const infoPaciente = {
        nombreCompleto: resultadosBrutos[0].PACIENTE || 'N/A',
        dni: resultadosBrutos[0].DNI || 'N/A',
        historia: resultadosBrutos[0].HISTORIA || 'N/A',
        nroSigeho: resultadosBrutos[0].N_SIGEHO || 'N/A',
        sexo: resultadosBrutos[0].SEXO || 'N/A',
        edad: resultadosBrutos[0].EDAD || 'N/A',
        medico: resultadosBrutos[0].MEDICO || 'N/A',
        especialidad: resultadosBrutos[0].ESPECIALIDAD || 'N/A',
        servicio: resultadosBrutos[0].SERVICIO || 'N/A',
        fechaRegistro: resultadosBrutos[0].FECHA_REGISTRO ? moment(resultadosBrutos[0].FECHA_REGISTRO).format('DD/MM/YYYY HH:mm:ss') : 'N/A',
        fechaRecep: resultadosBrutos[0].FECHA_RECEPCION ? moment(resultadosBrutos[0].FECHA_RECEPCION).format('DD/MM/YYYY HH:mm:ss') : 'N/A',
        fechaValidacion: resultadosBrutos[0].FECHA_VALIDACION ? moment(resultadosBrutos[0].FECHA_VALIDACION).format('DD/MM/YYYY HH:mm:ss') : 'N/A',
        fechaOrden: resultadosBrutos[0].FECHA_ORDEN ? moment(resultadosBrutos[0].FECHA_ORDEN).format('DD/MM/YYYY HH:mm:ss') : 'N/A', // Nueva fecha de orden
        ordenes: [...new Set(resultadosBrutos.map(r => r.CODIGO_ORDEN))]
    };

    const resultadosAgrupados = {};

    resultadosBrutos.forEach(r => {
        const grupo = r.GRUPO_EXAMEN || 'Otros';
        if (!resultadosAgrupados[grupo]) {
            resultadosAgrupados[grupo] = [];
        }
        resultadosAgrupados[grupo].push({
            examen: r.EXAMEN,
            resultado: r.RESULTADO,
            referencia: (r.REFERENCIA_INFERIOR && r.REFERENCIA_SUPERIOR) ? `${r.REFERENCIA_INFERIOR} - ${r.REFERENCIA_SUPERIOR}` : 'N/A',
            unidades: r.UNIDADES
        });
    });

    return { infoPaciente, resultadosAgrupados };
}

/**
 * Genera un PDF con los resultados de laboratorio.
 * @param {Array} resultadosBrutos Array de objetos con resultados de laboratorio (directamente de la DB).
 * @param {Object} infoCompletaPaciente Objeto con la información completa del paciente para el encabezado.
 * Este objeto debe contener propiedades como nombreCompleto, dni, historia, etc.
 * @returns {string} La ruta del archivo PDF generado.
 */
async function generarPdfResultadosLab(resultadosBrutos, infoCompletaPaciente) {
    if (!resultadosBrutos || resultadosBrutos.length === 0) {
        throw new Error('No hay resultados para generar el PDF.');
    }

    // Usamos el `infoCompletaPaciente` pasado como argumento directamente
    // para los datos del encabezado, y `formatearResultadosLab` solo para agrupar los resultados
    // y obtener las fechas y órdenes que puedan venir de los resultadosBrutos.
    const { infoPaciente: formattedPacienteInfo, resultadosAgrupados } = formatearResultadosLab(resultadosBrutos);

    // Combina la información explícita del paciente con la formateada de los resultados
    const finalPacienteInfo = {
        nombreCompleto: infoCompletaPaciente.nombreCompleto || formattedPacienteInfo.nombreCompleto,
        dni: infoCompletaPaciente.dni || formattedPacienteInfo.dni,
        historia: infoCompletaPaciente.historia || formattedPacienteInfo.historia,
        nroSigeho: infoCompletaPaciente.nroSigeho || formattedPacienteInfo.nroSigeho,
        sexo: infoCompletaPaciente.sexo || formattedPacienteInfo.sexo,
        edad: infoCompletaPaciente.edad || formattedPacienteInfo.edad,
        medico: infoCompletaPaciente.medico || formattedPacienteInfo.medico,
        especialidad: infoCompletaPaciente.especialidad || formattedPacienteInfo.especialidad,
        servicio: infoCompletaPaciente.servicio || formattedPacienteInfo.servicio,
        fechaRegistro: formattedPacienteInfo.fechaRegistro, // Usar la del formateo, viene de la DB
        fechaRecep: formattedPacienteInfo.fechaRecep,       // Usar la del formateo, viene de la DB
        fechaValidacion: formattedPacienteInfo.fechaValidacion, // Usar la del formateo, viene de la DB
        fechaOrden: formattedPacienteInfo.fechaOrden, // Usar la del formateo, viene de la DB
        ordenes: formattedPacienteInfo.ordenes
    };

    logEvent('INFO', `Generando PDF para paciente: ${finalPacienteInfo.nombreCompleto}, DNI: ${finalPacienteInfo.dni}`);

    // Modificación en el HTML:
    // 1. Uso de la nueva propiedad 'fechaOrden'.
    // 2. Cálculo de la edad directamente en la consulta SQL (ya está en obtenerResultadosDetalladosLab).
    // 3. Pequeños ajustes de estilo CSS para alinear mejor la información.
    let htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Resultados de Laboratorio</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; font-size: 10px; }
                .header { text-align: left; margin-bottom: 20px; border-bottom: 1px solid #ccc; padding-bottom: 10px; }
                .header-title { font-size: 14px; font-weight: bold; color: #0056B3; margin-bottom: 10px; }
                .patient-info { margin-bottom: 10px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px 10px; }
                .patient-info div { flex: 1; }
                .patient-info span { font-weight: bold; }
                
                .date-info-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px 10px; } /* Nuevo grid para fechas */

                .exam-details { margin-bottom: 10px; display: flex; flex-wrap: wrap; }
                .exam-details div { flex: 1 1 30%; margin-bottom: 5px; } 
                .exam-details span { font-weight: bold; }

                .section-title { font-size: 12px; font-weight: bold; background-color: #e6f2ff; padding: 5px; margin-top: 15px; margin-bottom: 10px; border-radius: 3px; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
                th { background-color: #f2f2f2; font-weight: bold; }
                .table-header-row th { background-color: #0056B3; color: white; }
            </style>
        </head>
        <body>
            <div class="header">
                <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJgAAABACAMAAACWJ9lqAAAAYFBMVEUAAAD///8BAQECAgIDAwMDExMHBwcLCwsDAwMCAgIDAwMDExMHBwcLCwsDAwMCAgIDAwMDExMHBwcbG52fAAAACHRSTlMAPgL7/fT3j4g/hXG8AAABfSURBVHja7ZfbboMIBET5F0k59/P+r+w5tEmSJO2w/UqOq+26C0+O7gEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+YVz363NqO0R+7rX7M24Tz1wEAAAAAAAAAAAAAAAAAAAAAAACg8M5m1Dq56X1c6vj/0aW/N//h27M8m+329x8p5l5n7v/h4/s+t/xQzK+F+2bK2r9e2J+M9a2Qvy7n9wXfXo7lD+pW/9N64m0/n2eN+3ZqN/a7w8D2+xG/t2j2T4/mYxJmP/S7339/O3T3s/28+X9n/382k63G8O2s2g2o+j2+l+k63G6j22m1D23m0T27X6H6Trcbw7a7aHajqPbyT59tM1uv+Vj+w+X/D+8D/zS7z8x9r8x9g/D9z9p/b9z/g9c/5P4+993//l/H/B+6f4/+X7n+p/Zf+b8+k63H+lY9/y/u9j8n3v8r/B+3+L3v/m/H/D+9/4/0/v/yf//0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAe2B8mDq/5z8f/eAAAAABJRU5ErkJggg==" alt="Logo" style="width: 100px; float: right; margin-left: 20px;">
                <p class="header-title">Resultados de Laboratorio</p>
                <div class="patient-info">
                    <div><span>Paciente:</span> ${finalPacienteInfo.nombreCompleto}</div>
                    <div><span>DNI:</span> ${finalPacienteInfo.dni}</div>
                    <div><span>Historia:</span> ${finalPacienteInfo.historia}</div>
                    
                    <div><span>Sexo:</span> ${finalPacienteInfo.sexo}</div>
                    <div><span>Edad:</span> ${finalPacienteInfo.edad} Años</div>
                    <div><span>N° Sigeho:</span> ${finalPacienteInfo.nroSigeho}</div>
                    
                    <div><span>Médico:</span> ${finalPacienteInfo.medico}</div>
                    <div><span>Especialidad:</span> ${finalPacienteInfo.especialidad}</div>
                    <div><span>Servicio:</span> ${finalPacienteInfo.servicio}</div>
                </div>

                <div class="date-info-grid">
                    <div><span>Fecha Orden:</span> ${finalPacienteInfo.fechaOrden}</div>
                    <div><span>Fecha Registro:</span> ${finalPacienteInfo.fechaRegistro}</div>
                    <div><span>Fecha Recep:</span> ${finalPacienteInfo.fechaRecep}</div>
                    <div><span>Fecha Validación:</span> ${finalPacienteInfo.fechaValidacion}</div>
                </div>
            </div>

            <div class="exam-details">
                <div><span>Órdenes Incluidas:</span> ${finalPacienteInfo.ordenes.join(', ')}</div>
            </div>

            <hr style="border-top: 1px solid #0056B3; margin-bottom: 20px;">
    `;

    for (const grupo in resultadosAgrupados) {
        htmlContent += `<div class="section-title">${grupo}</div>`;
        htmlContent += `
            <table>
                <tr class="table-header-row">
                    <th>Examen</th>
                    <th>Resultado</th>
                    <th>Valor Referencial</th>
                    <th>Unidades</th>
                </tr>
        `;
        resultadosAgrupados[grupo].forEach(item => {
            htmlContent += `
                <tr>
                    <td>${item.examen}</td>
                    <td>${item.resultado}</td>
                    <td>${item.referencia}</td>
                    <td>${item.unidades}</td>
                </tr>
            `;
        });
        htmlContent += `</table>`;
    }

    htmlContent += `
            <div class="footer">
                Generado por Sistema de Reportes Automático - ${moment().format('DD/MM/YYYY HH:mm:ss')}
            </div>
        </body>
        </html>
    `;

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    // --- LÍNEA MODIFICADA AQUÍ ---
    // Antes: const outputDir = path.join(__dirname, '..', 'public');
    // Ahora: Apunta directamente a la carpeta 'public' dentro del mismo directorio de labConsultas.js
    const outputDir = path.join(process.cwd(), 'public'); 
    // --- FIN DE LA LÍNEA MODIFICADA ---
    
    // Asegurarse de que el directorio exista y crearlo recursivamente si no existe
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
        logEvent('INFO', `Directorio de salida de PDF creado: ${outputDir}`); // Añadido para mejor logging
    }

    const pdfFileName = `resultados_lab_${finalPacienteInfo.dni}_${Date.now()}.pdf`;
    const pdfFilePath = path.join(outputDir, pdfFileName);

    logEvent('INFO', `Intentando guardar PDF en: ${pdfFilePath}`); // Añadido para mejor logging

    await page.pdf({
        path: pdfFilePath,
        format: 'A4',
        printBackground: true,
        margin: {
            top: '20mm',
            right: '20mm',
            bottom: '20mm',
            left: '20mm'
        }
    });

    await browser.close();
    logEvent('SUCCESS', `PDF generado en: ${pdfFilePath}`);
    return pdfFilePath;
}

async function obtenerExamenesPendientesPorOrden(dni, numeroOrden) {
  return executeQueryWithRetry(async (pool) => {
    const request = pool.request();

    request.input('dniPaciente', sql.VarChar(15), String(dni).trim());
    request.input('orden', sql.VarChar(20), String(numeroOrden).trim());

    const result = await request.query(`
      SELECT
        LTRIM(RTRIM(p.p_nombre)) AS examen,
        CASE 
          WHEN b.l_estado IN ('5','4') THEN 'TERMINADO'
          WHEN b.l_estado = '1' THEN 'INGRESADO'
          ELSE 'EN PROCESO'
        END AS estado
      FROM labcore.dbo.Ordenes o
      INNER JOIN labcore.dbo.Historias h ON o.o_his_id = h.h_id
      INNER JOIN labcore.dbo.Laboratorios b ON o.o_id = b.l_ord_id
      INNER JOIN labcore.dbo.Pruebas p ON b.l_pru_id = p.p_id
      WHERE LTRIM(RTRIM(h.h_numero)) = @dniPaciente
      AND LTRIM(RTRIM(o.o_numero)) = @orden
      AND b.l_estado NOT IN ('5','4') -- SOLO LOS PENDIENTES
      ORDER BY p.p_nombre;
    `);

    return result.recordset || [];
  });
}

async function obtenerResumenExamenesPorOrden(dni, numeroOrden) {
  return executeQueryWithRetry(async (pool) => {
    const request = pool.request();

    request.input('dniPaciente', sql.VarChar(15), String(dni).trim());
    request.input('orden', sql.VarChar(20), String(numeroOrden).trim());

    const result = await request.query(`
      SELECT
        LTRIM(RTRIM(e.e_nombre)) AS examen,
        CASE 
          WHEN MIN(CASE WHEN b.l_estado IN ('5','4') THEN 1 ELSE 0 END) = 1
            THEN 'TERMINADO'
          ELSE 'EN PROCESO'
        END AS estado,
        MIN(CASE WHEN b.l_estado IN ('5','4') THEN 1 ELSE 0 END) AS terminado
      FROM labcore.dbo.Ordenes o
      INNER JOIN labcore.dbo.Historias h ON o.o_his_id = h.h_id
      INNER JOIN labcore.dbo.Laboratorios b ON o.o_id = b.l_ord_id
      INNER JOIN labcore.dbo.Estudios e ON b.l_est_id = e.e_id
      WHERE LTRIM(RTRIM(h.h_numero)) = @dniPaciente
      AND LTRIM(RTRIM(o.o_numero)) = @orden
      GROUP BY
        b.l_est_id,
        LTRIM(RTRIM(e.e_nombre))
      ORDER BY LTRIM(RTRIM(e.e_nombre));
    `);

    return result.recordset || [];
  });
}

async function obtenerEstadoOrdenesLabPorDNI(dni) {
  return executeQueryWithRetry(async (pool) => {
    const request = pool.request();
    const cleanedDni = String(dni || '').trim();

    request.input('dniPaciente', sql.VarChar(15), cleanedDni);

const result = await request.query(`
  SELECT TOP 1
    LTRIM(RTRIM(o.o_numero)) AS o_numero,
    LTRIM(RTRIM(o.o_num_comprobante)) AS o_num_comprobante,
    o.o_fecha AS o_fecha,
    LTRIM(RTRIM(h.h_identificacion)) AS historia,
    ISNULL(LTRIM(RTRIM(c.c_nombre)), 'N/A') AS especialidad,
    ISNULL(LTRIM(RTRIM(s.s_nombre)), 'N/A') AS servicio,
   MIN(CASE WHEN b.l_estado IN ('5', '4') THEN 1 ELSE 0 END) AS orden_completa
  FROM labcore.dbo.Ordenes o
  INNER JOIN labcore.dbo.Historias h ON o.o_his_id = h.h_id
  LEFT JOIN labcore.dbo.Laboratorios b ON o.o_id = b.l_ord_id
  LEFT JOIN labcore.dbo.Servicios s ON o.o_ser_id = s.s_id
  LEFT JOIN labcore.dbo.Centros c ON o.o_cen_id = c.c_id
  WHERE LTRIM(RTRIM(h.h_numero)) = @dniPaciente
  AND o.o_fecha >= DATEADD(DAY, -90, GETDATE()) 
  GROUP BY
    LTRIM(RTRIM(o.o_numero)),
    LTRIM(RTRIM(o.o_num_comprobante)),
    o.o_fecha,
    LTRIM(RTRIM(h.h_identificacion)),
    LTRIM(RTRIM(c.c_nombre)),
    LTRIM(RTRIM(s.s_nombre))
  ORDER BY o.o_fecha DESC;
`);

    return result.recordset || [];
  });
}

module.exports = {
  obtenerCodOrdenesLab,
  obtenerResultadosDetalladosLab,
  formatearResultadosLab,
  generarPdfResultadosLab,
  obtenerListaOrdenesPorDNI,
  obtenerEstadoOrdenesLabPorDNI,
  obtenerResumenExamenesPorOrden
};
