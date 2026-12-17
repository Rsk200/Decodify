import Phaser from 'phaser';

/**
 * Image file that is decoded off the main thread. Uploading an undecoded `<img>` makes the browser
 * decode it synchronously, which froze the loading screen for seconds with this much HD art.
 */
export class BitmapFile extends Phaser.Loader.FileTypes.ImageFile {
  override onProcess(): void {
    const blob = this.xhrLoader?.response as Blob | undefined;
    if (!(blob instanceof Blob) || typeof createImageBitmap !== 'function') {
      super.onProcess();
      return;
    }
    this.state = Phaser.Loader.FILE_PROCESSING;
    createImageBitmap(blob, { premultiplyAlpha: 'premultiply' }).then(
      (bitmap) => {
        this.data = bitmap;
        this.onProcessComplete();
      },
      () => super.onProcess(),
    );
  }
}

export function loadBitmap(scene: Phaser.Scene, key: string, url: string): void {
  scene.load.addFile(new BitmapFile(scene.load, key, url));
}
