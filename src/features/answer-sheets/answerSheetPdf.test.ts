import { describe, expect, it } from "vitest";

import {
  answerSheetQuestionHeight,
  getAnswerSheetQuestionKinds,
  paginateAnswerSheetQuestions,
  type AnswerSheetConfig,
  type AnswerSheetQuestion
} from "./answerSheetPdf";

describe("answer-sheet response layouts", () => {
  it("supports multiple response kinds on one question and keeps legacy questions readable", () => {
    const question: AnswerSheetQuestion = {
      kind: "long-answer",
      kinds: ["long-answer", "short-answer", "fill-blanks", "multiple-choice", "true-false"]
    };

    expect(getAnswerSheetQuestionKinds(question)).toEqual([
      "long-answer", "short-answer", "fill-blanks", "multiple-choice", "true-false"
    ]);
    expect(getAnswerSheetQuestionKinds({ kind: "written" })).toEqual(["long-answer"]);
  });

  it("lays short-answer parts below or beside one another according to placement", () => {
    const question: AnswerSheetQuestion = {
      kind: "short-answer",
      shortAnswerParts: 3,
      shortAnswerLines: 1
    };

    expect(answerSheetQuestionHeight({ ...question, shortAnswerPlacement: "below" }, "A4"))
      .toBeGreaterThan(answerSheetQuestionHeight({ ...question, shortAnswerPlacement: "beside" }, "A4"));
  });

  it("splits tall combined questions across pages without losing response kinds", () => {
    const question: AnswerSheetQuestion = {
      kind: "multiple-choice",
      kinds: ["multiple-choice", "true-false", "short-answer", "long-answer", "fill-blanks"],
      shortAnswerParts: 8,
      shortAnswerLines: 2,
      shortAnswerPlacement: "below",
      longAnswerLines: 8,
      blankCount: 8
    };
    const config: AnswerSheetConfig = {
      title: "Test",
      institute: "",
      subject: "",
      date: "",
      pageSize: "A5",
      includeIdentityFields: true,
      questions: [question]
    };
    const pages = paginateAnswerSheetQuestions(config);
    const renderedQuestions = pages.flat();

    expect(pages.length).toBeGreaterThan(1);
    expect(renderedQuestions.every((item) => item.number === 1)).toBe(true);
    expect(renderedQuestions.flatMap((item) => getAnswerSheetQuestionKinds(item.question)).sort())
      .toEqual(getAnswerSheetQuestionKinds(question).sort());
    expect(renderedQuestions.filter((item) => item.showPrompt)).toHaveLength(1);
    expect(renderedQuestions.every((item) =>
      answerSheetQuestionHeight(item.question, "A5", config.layoutMode, item.showPrompt, item.showTypeLabels) <= 595.28 - 31 - 162
    )).toBe(true);
  });
});
