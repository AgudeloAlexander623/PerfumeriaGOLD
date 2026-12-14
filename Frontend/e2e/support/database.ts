import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const ROOT_DIRECTORY = resolve(import.meta.dirname, '../../../')
const SEEDED_PRESENTATION_SKU = 'PP-001-30'

/** Cambia stock solo en el Compose E2E para simular una carrera durante checkout. */
export function setSeededPresentationStock(stock: 0 | 10): void {
  const projectName = process.env.COMPOSE_PROJECT_NAME
  if (!projectName) {
    throw new Error('COMPOSE_PROJECT_NAME es obligatorio para modificar la base E2E aislada.')
  }

  const composeFiles = [
    '-f',
    resolve(ROOT_DIRECTORY, 'docker-compose.yml'),
    '-f',
    resolve(ROOT_DIRECTORY, 'docker-compose.test.yml'),
  ]
  const sql = `UPDATE presentaciones SET stock = ${stock} WHERE sku = '${SEEDED_PRESENTATION_SKU}'`
  const output = execFileSync('docker', [
    'compose',
    '--project-name',
    projectName,
    ...composeFiles,
    'exec',
    '-T',
    'db',
    'psql',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    process.env.POSTGRES_USER ?? 'perfumesgold',
    '-d',
    'catalog_db',
    '-c',
    sql,
  ], {
    cwd: ROOT_DIRECTORY,
    encoding: 'utf8',
  })

  if (!output.includes('UPDATE 1')) {
    throw new Error(`No se pudo actualizar el stock E2E de ${SEEDED_PRESENTATION_SKU}.`)
  }
}
