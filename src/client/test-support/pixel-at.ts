/** The RGB of one pixel of a decoded image file, for browser tests. */
export async function pixelAt(file: Blob, x: number, y: number): Promise<number[]> {
  const bitmap = await createImageBitmap(file)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('No 2D context.')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]
}
