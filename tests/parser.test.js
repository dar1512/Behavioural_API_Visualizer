
import { describe, it, expect, beforeEach } from "vitest";
import Parser from "../parser.js";

describe("Behavioural API Parser", () => {

    beforeEach(() => {
        globalThis.window = {
            typeDirectory: {
                loaded: true,
                types: [
                    { name: "int" },
                    { name: "number" },
                    { name: "string" },
                    { name: "boolean" }
                ]
            }
        };
    });

    it("parses a send action", () => {
        const result = new Parser("!int.end").parse();

        expect(result.type).toBe("send");
        expect(result.valueType).toBe("int");
        expect(result.next.type).toBe("end");
    });

    it("parses a receive action", () => {
        const result = new Parser("?string.end").parse();

        expect(result.type).toBe("receive");
        expect(result.valueType).toBe("string");
        expect(result.next.type).toBe("end");
    });

    it("parses external choice", () => {
        const result =
            new Parser("&{yes:end,no:end}").parse();

        expect(result.type).toBe("external-choice");
        expect(result.branches).toHaveLength(2);
        expect(result.branches[0].label).toBe("yes");
    });

    it("parses internal choice", () => {
        const result =
            new Parser("⊕{yes:end,no:end}").parse();

        expect(result.type).toBe("internal-choice");
        expect(result.branches).toHaveLength(2);
    });

    it("parses recursion and links its reference", () => {
        const result =
            new Parser("μX.!int.X").parse();

        const reference = result.body.next;

        expect(result.type).toBe("recursion");
        expect(result.variable).toBe("X");
        expect(reference.type).toBe("reference");
        expect(reference.definition).toBe(result);
    });

    it("rejects undefined recursion references", () => {
        expect(() => new Parser("μX.!int.Y").parse())
            .toThrow('Undefined recursion variable "Y"');
    });

    it("rejects an empty specification", () => {
        expect(() => new Parser("").parse())
            .toThrow("Specification cannot be empty.");
    });

});
