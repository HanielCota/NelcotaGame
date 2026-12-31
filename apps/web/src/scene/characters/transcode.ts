import { BasisUniversal, TranscoderTextureFormat } from "@h00w/basis-universal-transcoder";
import { expose, transfer } from "comlink";

const formats = {
  bc: TranscoderTextureFormat.cTFBC7_RGBA,
  s3tc: TranscoderTextureFormat.cTFBC3_RGBA,
  etc: TranscoderTextureFormat.cTFETC2_RGBA,
};

const basis = BasisUniversal.getInstance((imports) =>
  WebAssembly.instantiateStreaming(
    fetch("/basis.wasm", { signal: AbortSignal.timeout(12000) }),
    imports,
  ),
);

async function transcode(url: string, target: keyof typeof formats) {
  const [library, response] = await Promise.all([
    basis,
    fetch(url, { signal: AbortSignal.timeout(12000) }),
  ]);
  if (!response.ok) {
    throw new Error("Missing outfit");
  }

  const bytes = await response.bytes();
  const decoder = library.createKTX2Transcoder();

  try {
    if (!decoder.init(bytes) || !decoder.startTranscoding()) {
      throw new Error("Invalid KTX2 outfit");
    }

    const { levels } = decoder.getHeader();
    const mipmaps = Array.from({ length: levels }, (_, level) => {
      const result = decoder.transcodeImageLevel({ format: formats[target], level });
      if (result === null) {
        throw new Error("Unsupported outfit format");
      }

      // The next level overwrites the previous result in WASM memory.
      return { width: result.width, height: result.height, data: result.data.slice() };
    });

    return transfer(
      mipmaps,
      mipmaps.map((level) => level.data.buffer),
    );
  } finally {
    decoder.dispose();
  }
}

export type Transcode = typeof transcode;

expose(transcode);
