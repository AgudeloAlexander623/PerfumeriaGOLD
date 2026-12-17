export {};

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_FILE_BYTES = 8 * 1024 * 1024
const MAX_DIMENSION = 900
// Margen para que el JSON completo (imagen + metadatos) quede bajo el límite
// de cuerpo de 1 MB de Fastify tanto en el gateway como en catálogo.
const MAX_DATA_URL_LENGTH = 850_000

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('No se pudo leer la imagen seleccionada.'))
      }
    }
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'))
    reader.readAsDataURL(file)
  })
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'))
    image.src = source
  })
}

/**
 * Redimensiona y comprime la foto en el navegador para guardarla como data URL
 * sin superar el límite aceptado por el backend.
 */
export async function optimizeImageFile(file: File): Promise<string> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('La imagen debe ser PNG, JPEG, WEBP o GIF.')
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('La imagen no puede superar 8 MB.')
  }

  const original = await readFileAsDataUrl(file)

  // Conservar el GIF original evita perder animación; solo se limita su tamaño.
  if (file.type === 'image/gif') {
    if (original.length > MAX_DATA_URL_LENGTH) {
      throw new Error('El GIF es demasiado grande; elige una imagen más ligera.')
    }
    return original
  }

  const image = await loadImage(original)
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')

  if (!context) {
    if (original.length > MAX_DATA_URL_LENGTH) {
      throw new Error('La imagen es demasiado grande; elige una más ligera.')
    }
    return original
  }

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.drawImage(image, 0, 0, width, height)

  for (const quality of [0.82, 0.7, 0.58]) {
    const candidate = canvas.toDataURL('image/jpeg', quality)
    if (candidate.length <= MAX_DATA_URL_LENGTH) {
      return candidate
    }
  }

  throw new Error('La imagen optimizada sigue siendo muy pesada; elige una más pequeña.')
}
