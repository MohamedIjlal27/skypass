import { buildBcbp, type BcbpInput } from './bcbp';

const input: BcbpInput = {
  passenger: { firstName: 'Amira', lastName: 'Haddad' },
  reference: 'K7QX4M',
  origin: 'SHJ',
  destination: 'MCT',
  carrier: 'AUR',
  flightNumber: 204,
  departsOn: new Date('2027-03-01T14:05:00Z'),
  compartment: 'Y',
  seat: '12A',
  sequence: 7,
};

describe('buildBcbp', () => {
  it('produces the fixed-width mandatory section', () => {
    expect(buildBcbp(input)).toBe('M1HADDAD/AMIRA        EK7QX4M SHJMCTAUR0204 060Y012A0007 100');
  });

  it('is always 60 characters', () => {
    expect(buildBcbp(input)).toHaveLength(60);
    expect(
      buildBcbp({
        ...input,
        passenger: { firstName: 'Christopher-James', lastName: "O'Brien-Featherstone" },
      }),
    ).toHaveLength(60);
  });

  it('encodes the UTC day of year, including leap years', () => {
    expect(buildBcbp({ ...input, departsOn: new Date('2028-12-31T23:00:00Z') }).slice(44, 47)).toBe(
      '366',
    );
    expect(buildBcbp({ ...input, departsOn: new Date('2027-01-01T00:30:00Z') }).slice(44, 47)).toBe(
      '001',
    );
  });

  it('strips characters the format cannot carry from names', () => {
    const code = buildBcbp({ ...input, passenger: { firstName: 'Zoë', lastName: "O'Neil" } });
    expect(code.slice(2, 22)).toBe('ONEIL/ZO            ');
  });

  it('rejects data that would shift the fixed columns', () => {
    expect(() => buildBcbp({ ...input, origin: 'SHARJAH' })).toThrow('airport');
    expect(() => buildBcbp({ ...input, seat: 'A12' })).toThrow('seat');
    expect(() => buildBcbp({ ...input, carrier: 'aurora' })).toThrow('carrier');
  });
});
