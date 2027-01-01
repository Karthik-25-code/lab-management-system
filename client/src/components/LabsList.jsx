import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { Mail, Shield, User, HelpCircle, PackageOpen, Search, MapPin, School } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppContext } from '../context/AppContext';

export default function LabsList() {
  const { user } = useAppContext();
  const [labs, setLabs] = useState([]);
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [selectedSchool, setSelectedSchool] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchLabs = async () => {
      try {
        const res = await axios.get(`/labs`);
        setLabs(res.data);
      } catch (err) {
        console.error('Failed to load labs list:', err);
        toast.error('Failed to load physical labs list');
      } finally {
        setIsLoading(false);
      }
    };
    fetchLabs();
  }, []);

  // Hierarchy: District -> School -> Lab
  const districts = ['All', ...Array.from(new Set(labs.map(l => l.district).filter(Boolean)))];

  const schoolsInDistrict = [
    'All',
    ...Array.from(
      new Set(
        labs
          .filter(l => selectedDistrict === 'All' || l.district === selectedDistrict)
          .map(l => l.school)
          .filter(Boolean)
      )
    ),
  ];

  const handleDistrictChange = (val) => {
    setSelectedDistrict(val);
    setSelectedSchool('All');
  };

  const filteredLabs = labs.filter(lab => {
    const matchesDistrict = selectedDistrict === 'All' || lab.district === selectedDistrict;
    const matchesSchool = selectedSchool === 'All' || lab.school === selectedSchool;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (lab.district || '').toLowerCase().includes(q) ||
      (lab.school || '').toLowerCase().includes(q) ||
      (lab.name || '').toLowerCase().includes(q) ||
      (lab.description || '').toLowerCase().includes(q);
    return matchesDistrict && matchesSchool && matchesSearch;
  });

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading physical labs...</div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <PackageOpen className="h-8 w-8 text-primary" /> Physical Laboratories
          </h1>
          <p className="text-muted-foreground mt-1">
            {user?.role === 'student'
              ? 'View your assigned laboratories. Filter by District → School or search below.'
              : 'View physical labs, hardware component mappings, and contact personnel.'}
          </p>
        </div>

        {/* Hierarchical District -> School -> Search Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <select
            value={selectedDistrict}
            onChange={e => handleDistrictChange(e.target.value)}
            aria-label="Filter by District"
            className="h-10 rounded-full border border-white/20 dark:border-neutral-800 bg-white/60 dark:bg-neutral-950/90 backdrop-blur-md px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {districts.map(d => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Districts' : `District: ${d}`}
              </option>
            ))}
          </select>

          <select
            value={selectedSchool}
            onChange={e => setSelectedSchool(e.target.value)}
            aria-label="Filter by School"
            className="h-10 rounded-full border border-white/20 dark:border-neutral-800 bg-white/60 dark:bg-neutral-950/90 backdrop-blur-md px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {schoolsInDistrict.map(s => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Schools' : `School: ${s}`}
              </option>
            ))}
          </select>

          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by district, school, or lab name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-full border border-white/20 dark:border-neutral-800 bg-white/60 dark:bg-neutral-950/90 backdrop-blur-md pl-10 pr-4 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
        </div>
      </div>

      {labs.length === 0 ? (
        <Card className="bg-white/40 dark:bg-neutral-950/90 border-dashed border-2 dark:border-neutral-800">
          <CardContent className="flex flex-col items-center justify-center p-12 text-muted-foreground text-center">
            <PackageOpen className="h-12 w-12 mb-4 opacity-50" />
            <p className="font-semibold">
              {user?.role === 'student'
                ? 'You are not assigned to any laboratory yet.'
                : 'No laboratories configured yet.'}
            </p>
            <p className="text-sm mt-1">
              {user?.role === 'student'
                ? 'Please contact an administrator to assign you to a lab.'
                : 'Please check back later or contact an administrator.'}
            </p>
          </CardContent>
        </Card>
      ) : filteredLabs.length === 0 ? (
        <Card className="bg-white/40 dark:bg-neutral-950/90 border-dashed border-2 dark:border-neutral-800">
          <CardContent className="flex flex-col items-center justify-center p-12 text-muted-foreground text-center">
            <Search className="h-10 w-10 mb-3 opacity-50" />
            <p className="font-semibold">No labs match your District / School search.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredLabs.map(lab => (
            <Card key={lab._id} className="bg-white/60 dark:bg-neutral-950/90 backdrop-blur-xl border-white/20 dark:border-neutral-800 shadow-xl overflow-hidden flex flex-col justify-between hover:shadow-2xl transition-all">
              <div>
                <CardHeader className="bg-muted/10 border-b dark:border-neutral-800 pb-4">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {lab.district && (
                      <Badge variant="outline" className="text-[11px] gap-1">
                        <MapPin className="h-3 w-3" /> {lab.district}
                      </Badge>
                    )}
                    {lab.school && (
                      <Badge variant="secondary" className="text-[11px] gap-1">
                        <School className="h-3 w-3" /> {lab.school}
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-xl text-slate-800 dark:text-slate-100">{lab.name}</CardTitle>
                  <CardDescription className="text-slate-500 dark:text-slate-400 mt-1.5">{lab.description || 'No description provided.'}</CardDescription>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  {/* Manager and Assistants Section */}
                  <div className="space-y-3.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Lab Personnel</h4>

                    {/* Manager */}
                    {lab.manager && (
                      <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-neutral-900 border border-slate-100 dark:border-neutral-800">
                        <Shield className="h-4 w-4 text-primary mt-1 flex-shrink-0" />
                        <div className="text-xs">
                          <p className="font-bold text-slate-700 dark:text-slate-200">{lab.manager.name} (Manager)</p>
                          <a href={`mailto:${lab.manager.email}`} className="text-primary hover:underline flex items-center gap-1 mt-0.5">
                            <Mail className="h-3 w-3" /> {lab.manager.email}
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Assistants */}
                    {lab.assistants && lab.assistants.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-slate-400" /> Lab Assistants / DAs:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {lab.assistants.map(assistant => (
                            <div key={assistant._id} className="p-2 rounded-lg bg-slate-50/70 dark:bg-neutral-900/80 border dark:border-neutral-800 text-[11px]">
                              <p className="font-semibold text-slate-700 dark:text-slate-200">{assistant.name}</p>
                              <a href={`mailto:${assistant.email}`} className="text-slate-500 dark:text-slate-400 hover:underline flex items-center gap-1 mt-0.5">
                                <Mail className="h-2.5 w-2.5" /> {assistant.email}
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Components Section */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Inventory Map</h4>
                    {lab.components && lab.components.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                        {lab.components.map(comp => (
                          <Badge key={comp._id} variant="secondary" className="text-[10px] bg-slate-100 text-slate-700 border dark:bg-neutral-900 dark:text-slate-300 dark:border-neutral-700 py-0.5">
                            {comp.name} ({comp.availableQuantity} available)
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" /> No components mapped to this lab.
                      </p>
                    )}
                  </div>
                </CardContent>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
