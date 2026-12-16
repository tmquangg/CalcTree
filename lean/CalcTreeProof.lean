/-! # Verified postfix stack evaluator

This formal model isolates CalcTree's literal and addition nodes. `PostfixRuns`
is the transition semantics of the postfix stack algorithm: literals push,
addition consumes right then left and pushes their sum. The production code
supports more node and operator cases; this theorem formalizes the core stack
invariant for the literal/addition fragment. -/

inductive CalcExpr where
  | literal : Nat → CalcExpr
  | add : CalcExpr → CalcExpr → CalcExpr
deriving Repr, DecidableEq

inductive PostfixToken where
  | push : Nat → PostfixToken
  | add : PostfixToken
deriving Repr, DecidableEq

def calcEval : CalcExpr → Nat
  | .literal n => n
  | .add left right => calcEval left + calcEval right

def encodePostfix : CalcExpr → List PostfixToken
  | .literal n => [.push n]
  | .add left right => encodePostfix left ++ encodePostfix right ++ [.add]

inductive PostfixRuns : List PostfixToken → List Nat → List Nat → Prop where
  | done (stack : List Nat) : PostfixRuns [] stack stack
  | push (value : Nat) (tokens : List PostfixToken) (stack result : List Nat)
      (tailRuns : PostfixRuns tokens (value :: stack) result) :
      PostfixRuns (.push value :: tokens) stack result
  | add (right left : Nat) (tokens : List PostfixToken) (stack result : List Nat)
      (tailRuns : PostfixRuns tokens ((left + right) :: stack) result) :
      PostfixRuns (.add :: tokens) (right :: left :: stack) result

theorem postfixRuns_append {first second : List PostfixToken} {initial middle final : List Nat}
    (firstRuns : PostfixRuns first initial middle)
    (secondRuns : PostfixRuns second middle final) :
    PostfixRuns (first ++ second) initial final := by
  induction firstRuns with
  | done => simpa using secondRuns
  | push value tokens stack middle _ ih =>
      simpa using PostfixRuns.push value (tokens ++ second) stack final (ih secondRuns)
  | add right left tokens stack middle _ ih =>
      simpa using PostfixRuns.add right left (tokens ++ second) stack final (ih secondRuns)

theorem postfix_correct (expression : CalcExpr) (stack : List Nat) :
    PostfixRuns (encodePostfix expression) stack (calcEval expression :: stack) := by
  induction expression generalizing stack with
  | literal value =>
      exact PostfixRuns.push value [] stack (value :: stack) (PostfixRuns.done (value :: stack))
  | add left right ihLeft ihRight =>
      have leftRuns := ihLeft stack
      have rightRuns := ihRight (calcEval left :: stack)
      have operandsRun := postfixRuns_append leftRuns rightRuns
      have addRun : PostfixRuns [.add] (calcEval right :: calcEval left :: stack)
          ((calcEval left + calcEval right) :: stack) := by
        exact PostfixRuns.add (calcEval right) (calcEval left) [] stack
          ((calcEval left + calcEval right) :: stack)
          (PostfixRuns.done ((calcEval left + calcEval right) :: stack))
      simpa only [encodePostfix, calcEval] using postfixRuns_append operandsRun addRun

#print axioms postfix_correct
