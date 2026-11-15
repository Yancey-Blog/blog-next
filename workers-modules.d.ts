declare module '*.wasm?module' {
  const module: WebAssembly.Module
  export default module
}
declare module '@jsquash/avif/codec/enc/avif_enc.js' {
  const create: (options: Record<string, unknown>) => Promise<{
    encode(
      data: Uint8Array,
      width: number,
      height: number,
      options: unknown
    ): Uint8Array
  }>
  export default create
}
