
import { describe, it, expect, beforeEach } from "vitest";
import SubtypeChecker from "../subtype-checker.js";

describe("Behavioural Subtype Checker", () => {

    beforeEach(() => {
        globalThis.window = {
            typeDirectory: {
                loaded: true,
                types: [
                    {
                        id: "int",
                        name: "int",
                        definition: null,
                        relationships: []
                    },
                    {
                        id: "number",
                        name: "number",
                        definition: null,
                        relationships: []
                    },
                    {
                        id: "string",
                        name: "string",
                        definition: null,
                        relationships: []
                    },
                    {
                        id: "PositiveInt",
                        name: "PositiveInt",
                        definition: {
                            kind: "refinement",
                            base: "int",
                            constraints: { minimum: 0 }
                        },
                        relationships: []
                    },
                    {
                        id: "BoundedIntegerTest",
                        name: "BoundedIntegerTest",
                        definition: {
                            kind: "refinement",
                            base: "int",
                            constraints: {
                                minimum: 0,
                                maximum: 100
                            }
                        },
                        relationships: []
                    },
                    {
                        id: "BoundedStringTest",
                        name: "BoundedStringTest",
                        definition: {
                            kind: "refinement",
                            base: "string",
                            constraints: {
                                minLength: 2,
                                maxLength: 8
                            }
                        },
                        relationships: []
                    }
                ]
            }
        };
    });

    it("recognises a bounded integer as a PositiveInt subtype", () => {
        const checker = new SubtypeChecker();

        expect(
            checker.isBaseSubtype(
                "BoundedIntegerTest",
                "PositiveInt"
            )
        ).toBe(true);
    });

    it("recognises a refinement as a subtype of its base type", () => {
        const checker = new SubtypeChecker();

        expect(
            checker.isBaseSubtype("PositiveInt", "int")
        ).toBe(true);
    });

    it("rejects the reverse numeric refinement relationship", () => {
        const checker = new SubtypeChecker();

        expect(
            checker.isBaseSubtype("PositiveInt", "BoundedIntegerTest")
        ).toBe(false);
    });

    it("recognises a bounded string as a string subtype", () => {
        const checker = new SubtypeChecker();

        expect(
            checker.isBaseSubtype("BoundedStringTest", "string")
        ).toBe(true);
    });

    it("checks send actions covariantly", () => {
        const checker = new SubtypeChecker();

        const subtype = {
            type: "send",
            valueType: "BoundedIntegerTest",
            next: { type: "end" }
        };

        const supertype = {
            type: "send",
            valueType: "PositiveInt",
            next: { type: "end" }
        };

        expect(checker.isSubtype(subtype, supertype)).toBe(true);
    });

    it("rejects an invalid send covariance relationship", () => {
        const checker = new SubtypeChecker();

        const subtype = {
            type: "send",
            valueType: "PositiveInt",
            next: { type: "end" }
        };

        const supertype = {
            type: "send",
            valueType: "BoundedIntegerTest",
            next: { type: "end" }
        };

        expect(checker.isSubtype(subtype, supertype)).toBe(false);
    });

    it("checks receive actions contravariantly", () => {
        const checker = new SubtypeChecker();

        const subtype = {
            type: "receive",
            valueType: "PositiveInt",
            next: { type: "end" }
        };

        const supertype = {
            type: "receive",
            valueType: "BoundedIntegerTest",
            next: { type: "end" }
        };

        expect(checker.isSubtype(subtype, supertype)).toBe(true);
    });

    it("checks external choice branch inclusion", () => {
        const checker = new SubtypeChecker();

        const subtype = {
            type: "external-choice",
            branches: [
                { label: "continue", next: { type: "end" } },
                { label: "finish", next: { type: "end" } },
                { label: "extra", next: { type: "end" } }
            ]
        };

        const supertype = {
            type: "external-choice",
            branches: [
                { label: "continue", next: { type: "end" } },
                { label: "finish", next: { type: "end" } }
            ]
        };

        expect(checker.isSubtype(subtype, supertype)).toBe(true);
    });

    it("checks internal choice branch inclusion", () => {
        const checker = new SubtypeChecker();

        const subtype = {
            type: "internal-choice",
            branches: [
                { label: "continue", next: { type: "end" } }
            ]
        };

        const supertype = {
            type: "internal-choice",
            branches: [
                { label: "continue", next: { type: "end" } },
                { label: "finish", next: { type: "end" } }
            ]
        };

        expect(checker.isSubtype(subtype, supertype)).toBe(true);
    });

    it("rejects incompatible termination behaviour", () => {
        const checker = new SubtypeChecker();

        const subtype = {
            type: "send",
            valueType: "int",
            next: { type: "end" }
        };

        const supertype = { type: "end" };

        expect(checker.isSubtype(subtype, supertype)).toBe(false);
    });

});
