// vite-plugin-graphql-loader exports each operation of a .graphql file under its own name, as a
// DocumentNode. It generates no types, so the names cannot be declared here.
declare module '*.graphql'

// not in lib.dom: only some browsers have it (browser/qrDetector.ts)
interface Window {
  BarcodeDetector?: {
    new (options: {
      formats: string[]
    }): {
      detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
    }
    getSupportedFormats(): Promise<string[]>
  }
}
