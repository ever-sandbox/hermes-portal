import { Fragment } from "react";

const URL = /(https:\/\/[^\s<>"')]+)/g;

/** Texto do engine com as URLs https viradas em link (ex.: "PR #46 aberto: https://…"). */
export function Linkify({ text }: { text: string }) {
  const parts = text.split(URL);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <a key={index} href={part} rel="noreferrer" target="_blank">
            {part.replace(/^https:\/\/(www\.)?/, "")}
          </a>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
