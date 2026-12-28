// Writes the answers of the mobile app's blast_core package to a file that the
// TypeScript port is tested against. See README.md in this folder.
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:blast_core/blast_core.dart';

typedef Json = Map<String, Object?>;

final random = Random(20261228);

double between(double low, double high, [int digits = 2]) =>
    double.parse((low + random.nextDouble() * (high - low)).toStringAsFixed(digits));

/// Either `value` or the message of the exception that [compute] throws.
Json attempt(Object? input, Object? Function() compute) {
  try {
    return {'input': input, 'value': compute()};
  } on BlastInputException catch (e) {
    return {'input': input, 'error': e.message};
  }
}

double odd(double value) => switch (random.nextInt(25)) {
  0 => 0,
  1 => -value,
  2 => value * 50,
  _ => value,
};

Json formulaCase() {
  final v = {
    'holeDiameterMm': odd(between(80, 200)),
    'chargeDiameterMm': odd(between(50, 160)),
    'densityGcc': odd(between(0.7, 1.7)),
    'burden': odd(between(1.5, 7)),
    'spacing': odd(between(1.5, 9)),
    'benchHeight': odd(between(4, 15)),
    'stemming': odd(between(1, 5)),
    'subgrade': odd(between(0, 1.5)),
    'deck': odd(between(0, 1.5)),
  };
  return attempt(v, () {
    final h = HoleDesign(
      holeDiameterMm: v['holeDiameterMm']!,
      chargeDiameterMm: v['chargeDiameterMm']!,
      densityGcc: v['densityGcc']!,
      burden: v['burden']!,
      spacing: v['spacing']!,
      benchHeight: v['benchHeight']!,
      stemming: v['stemming']!,
      subgrade: v['subgrade']!,
      deck: v['deck']!,
    );
    return {
      'holeDepth': h.holeDepth,
      'charge': h.charge,
      'volume': h.volume,
      'specificCharge': h.specificCharge,
    };
  });
}

Json simple(List<String> names, List<double> values, double Function(List<double>) f) =>
    attempt(Map.fromIterables(names, values), () => f(values));

Json benchCase() {
  final start = StartPoint.values[random.nextInt(6)];
  double? maybe(double value) => random.nextInt(4) == 0 ? null : odd(value);
  final input = {
    'version': 1,
    'plan': {
      'version': 1,
      'holesPerRow': random.nextInt(12) + (random.nextInt(30) == 0 ? 0 : 1),
      'initialTimeMs': random.nextInt(3) * 25,
      'delayWithinRowMs': random.nextInt(45),
      'delaysBetweenRowsMs': [
        for (var i = random.nextInt(7); i > 0; i--)
          random.nextInt(40) == 0 ? -5 : random.nextInt(110),
      ],
      'delayWindowMs': random.nextInt(30) == 0 ? 0 : random.nextInt(20) + 1,
      'start': start.name,
      'rightSideExtraMs': random.nextInt(3) * 9,
    },
    'chargePerHoleKg': maybe(between(5, 200)),
    'distanceM': maybe(between(50, 900)),
    'siteK': maybe(between(100, 1500)),
    'siteB': maybe(between(1, 2)),
    'velocityLimitMmS': maybe(between(2, 50)),
    'limitSource': random.nextBool() ? 'A table' : null,
  };
  return attempt(input, () {
    final a = BenchAnalysis(BenchDesign.fromJson(input));
    return {
      'json': a.design.toJson(),
      'times': [for (final h in a.delays.holes) h.time],
      'overlaps': [for (final h in a.delays.holes) h.overlaps],
      'maxHolesInWindow': a.delays.maxHolesInWindow,
      'lastFiringTime': a.delays.lastFiringTime,
      'totalCharge': a.totalCharge,
      'maxChargePerDelay': a.maxChargePerDelay,
      'peakVelocity': a.peakVelocity,
      'exceedsLimit': a.exceedsLimit,
    };
  });
}

Json tunnelCase() {
  final two = random.nextInt(4) > 0;
  final width = between(3.5, 9, 1);
  final height = between(width * (random.nextInt(25) == 0 ? 0.4 : 0.6), width * 1.2, 1);
  final wall = height - width / 2;
  final depth = random.nextInt(40) == 0 ? 12.0 : between(1.5, 4, 1);
  Json load(int delay) => {
    'delayNumber': random.nextInt(60) == 0 ? 101 : delay + random.nextInt(2),
    'cartridges': [random.nextInt(3), if (two) random.nextInt(4) + 1],
  };
  Json row(double y, int delay) => {
    'height': y,
    'holes': random.nextInt(9) + 1,
    'wallGap': between(0, 0.9, 1),
    'load': load(delay),
  };
  final input = {
    'version': 1,
    'width': width,
    'height': height,
    'holeDiameterMm': random.nextInt(30) == 0 ? 20.0 : between(38, 51, 0),
    'depth': depth,
    'pull': between(depth * 0.7, depth * (random.nextInt(30) == 0 ? 1.4 : 1), 2),
    'minHoleDistance': between(0.05, 0.4),
    'cartridges': [
      {'diameterMm': 32.0, 'lengthMm': 200.0, 'massKg': 0.2},
      if (two) {'diameterMm': 25.0, 'lengthMm': 200.0, 'massKg': 0.125},
    ],
    'cutRows': random.nextInt(4) + 1,
    'lowestCutRow': between(0.6, 1.5, 1),
    'cutRowSpacing': between(0.4, 0.8, 1),
    'stab': random.nextBool() ? {'depth': between(1, depth, 1), 'load': load(0)} : null,
    'columns': [
      for (var i = 0; i < random.nextInt(3) + 1; i++)
        {
          'step': between(0.4, 0.9, 1),
          'angle': random.nextInt(4) == 0 ? 90.0 : between(random.nextInt(20) == 0 ? 20 : 60, 90, 0),
          'load': load(1 + i),
        },
    ],
    'rings': [
      for (var i = 0; i < random.nextInt(4); i++)
        {
          'radius': between(0.5, width / 2, 1),
          'holes': random.nextInt(9) + 1,
          'firstAngle': between(0, 40, 0),
          'load': load(4 + i),
        },
    ],
    'rows': [for (var i = 0; i < random.nextInt(3); i++) row(between(0.3, 1, 1), 7)],
    'walls': random.nextInt(4) == 0
        ? null
        : {
            'holesPerSide': random.nextInt(5) + 1,
            'lowest': between(0, max(0.3, wall), 1),
            'unchargedBetween': random.nextInt(3),
            'load': load(9),
          },
    'crown': {
      'holes': random.nextInt(15) + 1,
      'firstAngle': between(0, 25, 0),
      'unchargedBetween': random.nextInt(30) == 0 ? 6 : random.nextInt(3),
      'load': load(10),
    },
    'lifters': row(0, 11),
    'delayTimesMs': random.nextInt(3) == 0
        ? {'1': 25}
        : {for (var i = 0; i < 14; i++) '$i': i * 25 + random.nextInt(4) * 7},
    'delayWindowMs': 8 + random.nextInt(10),
  };
  return attempt(input, () {
    final a = TunnelAnalysis(TunnelDesign.fromJson(input));
    Object? measure(FaceMeasure? m) =>
        m == null ? null : [m.from.x, m.from.y, m.to.x, m.to.y, m.length];
    return {
      'json': a.design.toJson(),
      'area': a.design.profile.area,
      'volume': a.volume,
      'totalCharge': a.totalCharge,
      'powderFactor': a.powderFactor,
      'maxChargePerDelay': a.maxChargePerDelay,
      'chargedHoles': a.chargedHoles,
      'unchargedHoles': a.unchargedHoles,
      'delaysWithoutTime': a.delaysWithoutTime,
      'steps': [for (final s in a.steps) [s.delayNumber, s.timeMs, s.holes, s.charge]],
      'issues': [for (final i in a.issues) {'message': i.message, 'holes': i.holes.length}],
      'groups': [
        for (final g in a.groups)
          {
            'name': g.name,
            'zone': g.zone.name,
            'delayNumber': g.delayNumber,
            'chargePerHole': g.chargePerHole,
            'unchargedLength': g.unchargedLength,
            'burden': measure(g.burden),
            'spacing': measure(g.spacing),
            'holes': [for (final h in g.holes) [h.x, h.y, h.endX, h.depth, h.length, h.charged]],
          },
      ],
    };
  });
}

void main(List<String> arguments) {
  final golden = {
    'holes': [for (var i = 0; i < 400; i++) formulaCase()],
    'volumes': [
      for (var i = 0; i < 60; i++)
        simple(['length', 'width', 'height'],
            [odd(between(1, 200)), odd(between(1, 100)), odd(between(1, 20))],
            (v) => rockVolume(length: v[0], width: v[1], height: v[2])),
    ],
    'vibrations': [
      for (var i = 0; i < 200; i++)
        simple(['k', 'b', 'distance', 'chargePerDelay'],
            [odd(between(50, 2000)), odd(between(0.8, 2.2)), odd(between(20, 1500)), odd(between(1, 900))],
            (v) => peakParticleVelocity(k: v[0], b: v[1], distance: v[2], chargePerDelay: v[3])),
    ],
    'benches': [for (var i = 0; i < 300; i++) benchCase()],
    'tunnels': [for (var i = 0; i < 250; i++) tunnelCase()],
  };
  File(arguments.single).writeAsStringSync('${jsonEncode(golden)}\n');
  for (final MapEntry(:key, :value) in golden.entries) {
    final failed = value.where((c) => c.containsKey('error')).length;
    print('$key: ${value.length} cases, $failed rejected');
  }
}
