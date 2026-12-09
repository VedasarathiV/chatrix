import ast
import math
import operator
from typing import Any

SAFE_FUNCS: dict[str, Any] = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "sqrt": math.sqrt,
    "log": math.log,
    "log10": math.log10,
    "exp": math.exp,
    "abs": abs,
    "round": round,
    "factorial": math.factorial,
    "comb": math.comb,
    "perm": math.perm,
}

SAFE_CONSTS: dict[str, float] = {
    "pi": math.pi,
    "e": math.e,
}

BINARY_OPS: dict[type, Any] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

UNARY_OPS: dict[type, Any] = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def _eval_node(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_node(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name) and node.id in SAFE_CONSTS:
        return SAFE_CONSTS[node.id]
    if isinstance(node, ast.BinOp) and type(node.op) in BINARY_OPS:
        left = _eval_node(node.left)
        right = _eval_node(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 1000:
            raise ValueError("Exponent too large.")
        return float(BINARY_OPS[type(node.op)](left, right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in UNARY_OPS:
        return float(UNARY_OPS[type(node.op)](_eval_node(node.operand)))
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in SAFE_FUNCS:
        args = [_eval_node(a) for a in node.args]
        if node.func.id in {"factorial", "comb", "perm"}:
            int_args = []
            for a in args:
                if not a.is_integer() or a < 0:
                    raise ValueError(f"{node.func.id} requires non-negative integers.")
                int_args.append(int(a))
            return float(SAFE_FUNCS[node.func.id](*int_args))
        return float(SAFE_FUNCS[node.func.id](*args))
    raise ValueError("Unsupported mathematical expression.")


def evaluate_math_expression(expression: str) -> dict[str, Any]:
    cleaned = expression.strip().replace("^", "**")
    if len(cleaned) > 200:
        raise ValueError("Expression too long.")
    tree = ast.parse(cleaned, mode="eval")
    result = _eval_node(tree)
    return {"expression": expression, "result": result}


def solve_quadratic(a: float, b: float, c: float) -> dict[str, Any]:
    if a == 0:
        if b == 0:
            raise ValueError("Not a valid equation (a=0, b=0).")
        return {"roots": [-c / b], "discriminant": None, "type": "linear"}
    disc = b * b - 4 * a * c
    if disc > 0:
        r1 = (-b + math.sqrt(disc)) / (2 * a)
        r2 = (-b - math.sqrt(disc)) / (2 * a)
        return {"roots": [r1, r2], "discriminant": disc, "type": "two_real"}
    if disc == 0:
        r = -b / (2 * a)
        return {"roots": [r], "discriminant": 0.0, "type": "repeated_real"}
    real = -b / (2 * a)
    imag = math.sqrt(-disc) / (2 * a)
    return {
        "roots": [f"{real:.4f} + {imag:.4f}i", f"{real:.4f} - {imag:.4f}i"],
        "discriminant": disc,
        "type": "complex",
    }

