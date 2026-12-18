import JSZip from "jszip";
import { describe, expect, it } from "vitest";

import { extractPptxAudioTracks } from "./pptxAudioImport";

async function createPresentationWithAudio() {
  const zip = new JSZip();
  zip.file("ppt/presentation.xml", `
    <p:presentation xmlns:p="p" xmlns:r="r">
      <p:sldIdLst><p:sldId id="1" r:id="slide-second"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>
  `);
  zip.file("ppt/_rels/presentation.xml.rels", `
    <Relationships>
      <Relationship Id="slide-second" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
    </Relationships>
  `);
  zip.file("ppt/slides/slide2.xml", `
    <p:sld xmlns:p="p" xmlns:a="a" xmlns:r="r">
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Narration"/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="1524000" y="685800"/><a:ext cx="400000" cy="400000"/></a:xfrm></p:spPr>
        <p:timing><a:audioFile r:link="audio-rId"/></p:timing>
      </p:sp>
    </p:sld>
  `);
  zip.file("ppt/slides/_rels/slide2.xml.rels", `
    <Relationships>
      <Relationship Id="audio-rId" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/audio" Target="../media/narration.mp3"/>
    </Relationships>
  `);
  zip.file("ppt/media/narration.mp3", new Uint8Array([1, 2, 3, 4]));
  return zip.generateAsync({ type: "blob" });
}

describe("PowerPoint embedded audio extraction", () => {
  it("extracts slide audio with its MIME type, slide order, and speaker placement", async () => {
    const tracks = await extractPptxAudioTracks(await createPresentationWithAudio());

    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toMatchObject({
      slideIndex: 0,
      fileName: "narration.mp3",
      mimeType: "audio/mpeg"
    });
    expect(tracks[0].position.x).toBeCloseTo(99.25);
    expect(tracks[0].position.y).toBeCloseTo(44.66);
    expect(tracks[0].blob.type).toBe("audio/mpeg");
    expect(tracks[0].blob.size).toBe(4);
  });

  it("returns no audio when the archive has no presentation relationship data", async () => {
    const zip = new JSZip();
    zip.file("readme.txt", "not a presentation");

    expect(await extractPptxAudioTracks(await zip.generateAsync({ type: "blob" }))).toEqual([]);
  });
});
