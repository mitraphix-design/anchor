/*
  MX_Unwanted_Anchor_Selector.jsx
  Version: 2.0 — Universal Edition (Script Font Safe)

  TARGET: 58 Points logic (v107) + Sharp Corner Protection Layer
  MODE: Silent / Headless (No UI, No Alerts)

  Description:
  - Runs instantly on current selection.
  - Removes "Line Sitters" and "Micro-Handles" (< 0.5pt).
  - Protects "B" Cusps (< 140 deg).
  - NEW: Multi-layer Sharp Corner Protection for script/calligraphic fonts.
  - Intended for use inside Illustrator Actions.
*/

(function () {
  // 1. Silent Checks
  if (app.documents.length === 0) return;

  // ============================================
  // MATH UTILITIES
  // ============================================
  function angle(p1, p2) {
    var dx = p2[0] - p1[0];
    var dy = p2[1] - p1[1];
    return Math.atan2(dy, dx) * 180 / Math.PI;
  }

  function dist(p1, p2) {
    return Math.sqrt(Math.pow(p2[0] - p1[0], 2) + Math.pow(p2[1] - p1[1], 2));
  }

  function normalizeAngle(a) {
    while (a < 0) a += 360;
    while (a >= 360) a -= 360;
    return a;
  }

  function distanceToNearest90(ang) {
    ang = normalizeAngle(ang);
    var targets = [0, 90, 180, 270];
    var minDist = 180;
    for (var i = 0; i < targets.length; i++) {
      var d = Math.abs(ang - targets[i]);
      if (d > 180) d = 360 - d;
      if (d < minDist) minDist = d;
    }
    return minDist;
  }

  function isAxisAligned(ang) {
    return distanceToNearest90(ang) <= 0.5;
  }

  // ============================================
  // SEGMENT CLASSIFICATION
  // ============================================
  function isSegmentStraight(fromPt, toPt) {
    var fromAnchor = fromPt.anchor;
    var fromRight = fromPt.rightDirection;
    var toAnchor = toPt.anchor;
    var toLeft = toPt.leftDirection;

    var fromHasHandle = !(fromRight[0] === fromAnchor[0] && fromRight[1] === fromAnchor[1]);
    var toHasHandle = !(toLeft[0] === toAnchor[0] && toLeft[1] === toAnchor[1]);

    return !fromHasHandle && !toHasHandle;
  }

  function isSegmentCurved(fromPt, toPt) {
    return !isSegmentStraight(fromPt, toPt);
  }

  // ============================================
  // HANDLE ANALYSIS
  // ============================================
  function getHandleInfo(pt) {
    var anchor = pt.anchor;
    var left = pt.leftDirection;
    var right = pt.rightDirection;

    var hasLeft = !(left[0] === anchor[0] && left[1] === anchor[1]);
    var hasRight = !(right[0] === anchor[0] && right[1] === anchor[1]);

    var leftLen = hasLeft ? dist(anchor, left) : 0;
    var rightLen = hasRight ? dist(anchor, right) : 0;

    var leftAngle = hasLeft ? angle(anchor, left) : null;
    var rightAngle = hasRight ? angle(anchor, right) : null;

    return {
      hasLeft: hasLeft,
      hasRight: hasRight,
      leftLen: leftLen,
      rightLen: rightLen,
      leftAngle: leftAngle,
      rightAngle: rightAngle,
      numHandles: (hasLeft ? 1 : 0) + (hasRight ? 1 : 0)
    };
  }

  // ============================================
  // TURN CALCULATION (Anchor-to-Anchor)
  // ============================================
  function getTurnAngle(pts, idx) {
    var n = pts.length;
    var prev = pts[(idx - 1 + n) % n];
    var curr = pts[idx];
    var next = pts[(idx + 1) % n];

    var inVec = [curr.anchor[0] - prev.anchor[0], curr.anchor[1] - prev.anchor[1]];
    var outVec = [next.anchor[0] - curr.anchor[0], next.anchor[1] - curr.anchor[1]];

    var aIn = Math.atan2(inVec[1], inVec[0]) * 180 / Math.PI;
    var aOut = Math.atan2(outVec[1], outVec[0]) * 180 / Math.PI;

    var diff = Math.abs(aIn - aOut);
    while (diff > 180) diff = 360 - diff;

    return diff;
  }

  // ============================================
  // TANGENT VECTOR CALCULATION
  // Uses actual handle directions when present, falls back to anchor-to-anchor.
  // This gives a geometrically accurate "true turn" at the point.
  // ============================================
  function getTrueTurnAngle(pts, idx) {
    var n = pts.length;
    var prevIdx = (idx - 1 + n) % n;
    var nextIdx = (idx + 1) % n;

    var prev = pts[prevIdx];
    var curr = pts[idx];
    var next = pts[nextIdx];

    // Incoming tangent: prefer the handle leaving the PREVIOUS point toward curr,
    // otherwise use the anchor-to-anchor vector.
    var inVec;
    var prevRight = prev.rightDirection;
    var prevAnchor = prev.anchor;
    var currAnchor = curr.anchor;
    var hasInHandle = !(prevRight[0] === prevAnchor[0] && prevRight[1] === prevAnchor[1]);
    if (hasInHandle) {
      // Tangent direction: from the outgoing handle of prev toward curr's anchor
      inVec = [currAnchor[0] - prevRight[0], currAnchor[1] - prevRight[1]];
    } else {
      // Fallback: check curr's leftDirection
      var currLeft = curr.leftDirection;
      var hasLeftHandle = !(currLeft[0] === currAnchor[0] && currLeft[1] === currAnchor[1]);
      if (hasLeftHandle) {
        inVec = [currAnchor[0] - currLeft[0], currAnchor[1] - currLeft[1]];
      } else {
        inVec = [currAnchor[0] - prevAnchor[0], currAnchor[1] - prevAnchor[1]];
      }
    }

    // Outgoing tangent: prefer the handle at curr pointing toward next
    var outVec;
    var currRight = curr.rightDirection;
    var nextAnchor = next.anchor;
    var hasOutHandle = !(currRight[0] === currAnchor[0] && currRight[1] === currAnchor[1]);
    if (hasOutHandle) {
      outVec = [currRight[0] - currAnchor[0], currRight[1] - currAnchor[1]];
    } else {
      // Fallback: next's leftDirection
      var nextLeft = next.leftDirection;
      var hasNextLeftHandle = !(nextLeft[0] === nextAnchor[0] && nextLeft[1] === nextAnchor[1]);
      if (hasNextLeftHandle) {
        outVec = [nextLeft[0] - currAnchor[0], nextLeft[1] - currAnchor[1]];
      } else {
        outVec = [nextAnchor[0] - currAnchor[0], nextAnchor[1] - currAnchor[1]];
      }
    }

    // Compute the angle between inVec and outVec using the dot product
    var inLen = Math.sqrt(inVec[0] * inVec[0] + inVec[1] * inVec[1]);
    var outLen = Math.sqrt(outVec[0] * outVec[0] + outVec[1] * outVec[1]);

    if (inLen < 0.0001 || outLen < 0.0001) {
      // Degenerate — fall back to anchor-to-anchor
      return getTurnAngle(pts, idx);
    }

    var dot = (inVec[0] * outVec[0] + inVec[1] * outVec[1]) / (inLen * outLen);
    // Clamp to avoid floating point errors in acos
    dot = Math.min(1.0, Math.max(-1.0, dot));
    var angleBetween = Math.acos(dot) * 180 / Math.PI;

    return angleBetween; // 0 = straight-through, 180 = sharp hairpin turn
  }

  // ============================================
  // POINT CLASSIFICATION
  // ============================================

  function areHandlesAligned(handles) {
    if (handles.leftAngle === null || handles.rightAngle === null) return true;

    var diff = Math.abs(handles.leftAngle - handles.rightAngle);
    while (diff > 180) diff = 360 - diff;

    // Handles are aligned if they're within 5° of straight line
    return (diff < 5.0 || diff > 175.0);
  }

  function isCorner(path, idx) {
    var pts = path.pathPoints;
    var pt = pts[idx];
    var handles = getHandleInfo(pt);

    // For 0-handle points: only corners if > 3° angle change
    if (handles.numHandles === 0) {
      var turn = getTurnAngle(pts, idx);
      var deviation = Math.abs(180 - turn);
      return deviation > 3.0;
    }

    // For handled points: require sharp turn AND handles are NOT aligned
    var turn = getTurnAngle(pts, idx);
    var isSharpTurn = (turn < 25.0 || turn > 155.0); // More strict turn threshold

    return isSharpTurn && !areHandlesAligned(handles);
  }

  function isTangency(path, idx) {
    var pts = path.pathPoints;
    var n = pts.length;
    var pt = pts[idx];
    var prev = pts[(idx - 1 + n) % n];
    var next = pts[(idx + 1) % n];

    var handles = getHandleInfo(pt);
    var segInCurved = isSegmentCurved(prev, pt);
    var segOutCurved = isSegmentCurved(pt, next);

    if (handles.numHandles === 2 && segInCurved && segOutCurved) {
      var leftAxisAligned = isAxisAligned(handles.leftAngle);
      var rightAxisAligned = isAxisAligned(handles.rightAngle);
      return leftAxisAligned && rightAxisAligned;
    }
    return false;
  }

  function isSharpCusp(path, idx) {
    var pts = path.pathPoints;
    var pt = pts[idx];
    var handles = getHandleInfo(pt);

    // Only consider points with exactly 2 handles
    if (handles.numHandles !== 2) return false;

    var diff = Math.abs(handles.leftAngle - handles.rightAngle);
    while (diff > 180) diff = 360 - diff;

    // Protect sharp V-shapes (between 30-150 deg)
    if (diff > 30.0 && diff < 150.0) {
      return true;
    }

    return false;
  }

  function isConnector(path, idx) {
    var pts = path.pathPoints;
    var n = pts.length;
    var prev = pts[(idx - 1 + n) % n];
    var next = pts[(idx + 1) % n];

    var handles = getHandleInfo(pts[idx]);
    var segInStraight = isSegmentStraight(prev, pts[idx]);
    var segOutStraight = isSegmentStraight(pts[idx], next);
    var segInCurved = !segInStraight;
    var segOutCurved = !segOutStraight;

    var turnAngle = getTurnAngle(pts, idx);
    var isSmooth = Math.abs(180 - turnAngle) < 3.0;

    // MICRO-HANDLE FILTER
    if (isSmooth) {
      var docUnits = app.activeDocument.rulerUnits;
      var unitScale = (docUnits === RulerUnits.Points) ? 1 :
        (docUnits === RulerUnits.Millimeters) ? 2.83465 : 1;
      var minHandleLen = 0.5 * unitScale;

      var maxHandleLen = Math.max(handles.leftLen, handles.rightLen);
      if (maxHandleLen < minHandleLen) {
        return false; // Trash micro-handles
      }
    }

    // Case 1: 1-handle connector (curve-to-straight or straight-to-curve)
    if (handles.numHandles === 1) {
      if ((segInStraight && segOutCurved) || (segInCurved && segOutStraight)) {
        return true;
      }
    }

    // Case 3: 1-handle asymmetric cusp (BOTH sides curved)
    // A single-handle point flanked by two curved segments is a genuine
    // intentional cusp — typical of inner crotches in script/calligraphic
    // fonts where the stroke changes direction sharply on one side.
    // isSharpCusp() misses it (needs 2 handles). isCorner() misses it
    // (its "sharp turn" window is < 25° or > 155°, too narrow for moderate
    // corners). If the anchors show a visible direction change (> 15°),
    // this is a real structural point that must be kept.
    if (handles.numHandles === 1 && segInCurved && segOutCurved) {
      if (turnAngle > 15.0) {
        return true;
      }
    }

    // Case 2: 2 handle connector
    if (handles.numHandles === 2) {
      if ((segInStraight && segOutCurved) || (segInCurved && segOutStraight)) {
        return true;
      }
    }

    return false;
  }

  // ============================================
  // SHARP CORNER PROTECTION — LAYER 1
  // Geometric True-Turn Guard (handles-aware tangent vectors)
  //
  // Catches sharp corners on script/calligraphic fonts where:
  // - The anchor sits at a real geometric tip or point
  // - Existing isCorner() misses because the turn is in the 25–155° "grey zone"
  //   but the TRUE tangent angle is actually very sharp
  //
  // getTrueTurnAngle returns 0° = straight through, ~180° = hairpin.
  // A trueTurn > SHARP_CORNER_THRESHOLD means the path genuinely changes
  // direction sharply at this point. Threshold must be high (80°+) because
  // smooth Bezier curves can have tangent changes of 50–70° at normal anchors.
  // ============================================
  var SHARP_CORNER_THRESHOLD = 80.0; // degrees — tune up = more selective

  function isGeometricSharpCorner(path, idx) {
    var pts = path.pathPoints;
    var trueTurn = getTrueTurnAngle(pts, idx);
    // Protect only genuine sharp corners — tangent must change by > 80°
    return trueTurn > SHARP_CORNER_THRESHOLD;
  }

  // ============================================
  // SHARP CORNER PROTECTION — LAYER 2
  // Handle-Divergence Guard
  //
  // On script fonts, pointed tips often have TWO handles with a very
  // narrow opening angle (< 30°) — a nearly-closed "V" at handle level.
  // The original isSharpCusp() window (30–150°) misses these.
  //
  // IMPORTANT: getTurnAngle returns 0° = straight, 180° = hairpin.
  // So deviation = |180 - turn|: high deviation = more hairpin-like.
  // We need a HIGH deviation (> 50°) meaning a strong anchor-level turn
  // to confirm the narrow handles belong to a real sharp tip, not a
  // smooth curve where handles just happen to be oriented similarly.
  // ============================================
  function isSharpHandleCusp(path, idx) {
    var pts = path.pathPoints;
    var pt = pts[idx];
    var handles = getHandleInfo(pt);

    if (handles.numHandles !== 2) return false;

    var diff = Math.abs(handles.leftAngle - handles.rightAngle);
    while (diff > 180) diff = 360 - diff;

    // Very narrow handle opening — typical of pointed script font tips
    if (diff < 30.0) {
      // Require a strong anchor-level turn to confirm it's a real corner
      var turn = getTurnAngle(pts, idx);
      var deviation = Math.abs(180 - turn);
      return deviation > 50.0; // Tighter: must be a genuinely sharp bend
    }

    return false;
  }

  // NOTE: isNarrowAnglePoint was removed.
  // getTurnAngle() returns 0° for straight-through and 180° for hairpin.
  // A "turn < 45°" check caught nearly-straight smooth arc segments
  // because gentle curves have small anchor-to-anchor direction changes.
  // The isGeometricSharpCorner() + isSharpHandleCusp() guards handle
  // all genuine script-font sharp corners without this false positive.

  // ============================================
  // MASTER ESSENTIAL CHECK
  // ============================================
  function isEssential(path, idx) {
    // Tier 1: Classic shape anchors
    if (isCorner(path, idx)) return true;
    if (isTangency(path, idx)) return true;
    if (isConnector(path, idx)) return true;
    if (isSharpCusp(path, idx)) return true;

    // Tier 2: Script Font / Calligraphic Sharp Corner Protection
    if (isGeometricSharpCorner(path, idx)) return true;
    if (isSharpHandleCusp(path, idx)) return true;

    return false;
  }

  // ============================================
  // MAIN PROCESSING
  // ============================================
  function processPath(path) {
    if (!path.pathPoints || path.pathPoints.length < 3) return;

    var pts = path.pathPoints;

    // Deselect all points on this path first
    for (var i = 0; i < pts.length; i++) {
      try { pts[i].selected = PathPointSelection.NOSELECTION; } catch (e) {}
    }

    // Select UNWANTED points
    for (var i = 0; i < pts.length; i++) {
      if (!isEssential(path, i)) {
        try { pts[i].selected = PathPointSelection.ANCHORPOINT; } catch (e) {}
      }
    }
  }

  function collectAllPaths(items, result) {
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item.typename === 'PathItem') {
        result.push(item);
      } else if (item.typename === 'GroupItem') {
        collectAllPaths(item.pageItems, result);
      } else if (item.typename === 'CompoundPathItem') {
        for (var j = 0; j < item.pathItems.length; j++) {
          result.push(item.pathItems[j]);
        }
      }
    }
  }

  // ============================================
  // ENTRY POINT
  // ============================================
  var doc = app.activeDocument;
  var selection = doc.selection;

  if (!selection || selection.length === 0) return; // Silent Exit

  var paths = [];
  collectAllPaths(selection, paths);

  if (paths.length === 0) return; // Silent Exit

  // Ensure a clean slate
  app.executeMenuCommand('deselectall');

  // Process
  for (var k = 0; k < paths.length; k++) {
    processPath(paths[k]);
  }

})();