from pricing import apply_discount, split_evenly

contract("apply_discount", apply_discount,
    file="examples/pricing.py",
    inputs=[gen.int(-5, 10**12), gen.int(-5, 105)],
    ensures=[
        {"says": "the result is whole cents, from 0 up to the price",
         "from": 'docstring: "whole cents, never negative and never more than the original price"',
         "check": lambda result, cents, percent: isinstance(result, int) and 0 <= result <= cents},
    ],
    rejects=[
        {"says": "raises ValueError for a negative price or a percent outside 0 to 100",
         "from": 'docstring: "Raises ValueError if cents < 0 or percent is not between 0 and 100"',
         "when": lambda cents, percent: cents < 0 or not 0 <= percent <= 100,
         "check": lambda error, cents, percent: isinstance(error, ValueError)},
    ],
    pure=True,
    unsaid=[{"ask": "Which way does half a cent round?", "input": [5, 50]}],
)

contract("split_evenly", split_evenly,
    file="examples/pricing.py",
    inputs=[gen.int(0, 10**6), gen.int(1, 12)],
    ensures=[
        {"says": "the shares add up to the amount exactly",
         "from": 'docstring: "The shares add up to cents exactly"',
         "check": lambda result, cents, people: sum(result) == cents},
        {"says": "no two shares differ by more than one cent",
         "from": 'docstring: "differ by at most one cent"',
         "check": lambda result, cents, people: max(result) - min(result) <= 1},
    ],
    unsaid=[{"ask": "What does splitting between zero people do?", "input": [100, 0]}],
)
