import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KulfiGlyph } from "./KulfiGlyph";
import { flavourColour } from "../../../packages/shared/flavour";

// Flavour swatches for the product form; product data, not brand colours.
const swatches = [
  "#f5ecd2",
  "#f3b33d",
  "#a7c96f",
  "#e6c28e",
  "#ffb03b",
  "#f3a5bd",
  "#f2788c",
  "#f05a68",
  "#5b2a5e",
  "#5468b8",
  "#6b3f2a",
  "#c98d4e",
  "#9ccf5a",
  "#8a5a2e",
];

// Shape and colour of the kulfi glyph. Empty colour means "from the name".
export function ProductLook({
  name,
  colour: initialColour,
  shape: initialShape,
}: {
  name: string;
  colour?: string | null;
  shape?: string;
}) {
  const { t } = useTranslation();
  const [colour, setColour] = useState(initialColour ?? "");
  const [shape, setShape] = useState(initialShape || "stick");
  const shown = colour || flavourColour(name);
  return (
    <fieldset className="productLook">
      <legend>{t("look")}</legend>
      <input type="hidden" name="colour" value={colour} />
      <input type="hidden" name="shape" value={shape} />
      <div className="lookShapes" role="radiogroup" aria-label={t("lookShape")}>
        {(["stick", "pot", "plate"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={shape === s}
            onClick={() => setShape(s)}
          >
            <KulfiGlyph item={{ name, colour: shown, shape: s }} size={44} />
            {t(
              s === "stick"
                ? "lookStick"
                : s === "pot"
                  ? "lookPot"
                  : "lookPlate",
            )}
          </button>
        ))}
      </div>
      <div
        className="lookColours"
        role="radiogroup"
        aria-label={t("lookColour")}
      >
        <button
          type="button"
          role="radio"
          aria-checked={!colour}
          className="lookAuto"
          onClick={() => setColour("")}
        >
          <i style={{ background: flavourColour(name) }} />
          {t("lookAuto")}
        </button>
        {swatches.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={colour === c}
            aria-label={c}
            className="lookSwatch"
            onClick={() => setColour(c)}
          >
            <i style={{ background: c }} />
          </button>
        ))}
        <label className="lookCustom">
          <input
            type="color"
            value={shown}
            aria-label={t("lookCustom")}
            onChange={(e) => setColour(e.target.value.toLowerCase())}
          />
          {t("lookCustom")}
        </label>
      </div>
    </fieldset>
  );
}
