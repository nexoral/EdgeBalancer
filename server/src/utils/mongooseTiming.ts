import mongoose, { type Schema } from 'mongoose';
import { getServerTimer } from './serverTiming';

const QUERY_START = Symbol('mongooseTimingStart');

const QUERY_OPS = [
  'find',
  'findOne',
  'findOneAndUpdate',
  'findOneAndDelete',
  'countDocuments',
  'updateOne',
  'updateMany',
  'deleteOne',
  'deleteMany',
] as const;

const HOOKED = Symbol('mongooseTimingHooked');

if (!(mongoose as any)[HOOKED]) {
  (mongoose as any)[HOOKED] = true;

  mongoose.plugin((schema: Schema) => {
    for (const op of QUERY_OPS) {
      schema.pre(op, function () {
        (this as any)[QUERY_START] = performance.now();
      });
      schema.post(op, function () {
        const startedAt = (this as any)[QUERY_START];
        if (startedAt !== undefined) {
          getServerTimer()?.add('db', performance.now() - startedAt);
        }
      });
    }

    schema.pre('save', function () {
      (this as any)[QUERY_START] = performance.now();
    });
    schema.post('save', function () {
      const startedAt = (this as any)[QUERY_START];
      if (startedAt !== undefined) {
        getServerTimer()?.add('db', performance.now() - startedAt);
      }
    });

    schema.pre('aggregate', function () {
      (this as any)[QUERY_START] = performance.now();
    });
    schema.post('aggregate', function () {
      const startedAt = (this as any)[QUERY_START];
      if (startedAt !== undefined) {
        getServerTimer()?.add('db', performance.now() - startedAt);
      }
    });
  });
}
